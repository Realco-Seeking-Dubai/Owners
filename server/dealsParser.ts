/**
 * Deals Parser — Parses Rooks board items into structured deals with participants.
 * 
 * Main item name = deal description (property + client names)
 * Sub-items = collaborators/agents with commission amounts
 * Names in main item = Clients (Buyer/Seller)
 * Names in sub-items = Agents/Collaborators
 * "RealCo" in sub-items = Company entry
 */

import { getDb } from "./db";
import { deals, dealParticipants, agents, contacts } from "../drizzle/schema";
import { eq, sql, and, like } from "drizzle-orm";
import * as fs from "fs";

// Known company names (not individual agents)
const COMPANY_NAMES = ["realco", "realco capital", "realco properties", "realco real estate"];

// Known agent names from Monday.com board settings
const KNOWN_AGENTS = [
  "Irfan", "Saad", "Saad Rana", "Waqas", "BK Ahmed", "Talha Rizvi",
  "Shehzad Zakir", "Rimsha Rezi", "Amna Ali", "Ana", "Apurav", "Holger",
  "Sachin Karia", "Sawan Karia", "Daniel Paul", "Kanwal", "Iqra",
  "Junaid Shehzad", "Abdul Rafay", "Mirza Furqan Baig", "Uzair Asif",
  "Mohammad Asif", "Omar Abbas", "Syed Rafay", "Ghulam Rasool",
  "Mohammad Rizwan", "hoozh", "Gibran", "Gibran Y. Bham"
];

const KNOWN_AGENTS_LOWER = KNOWN_AGENTS.map(a => a.toLowerCase());

function isCompanyName(name: string): boolean {
  return COMPANY_NAMES.some(c => name.toLowerCase().includes(c));
}

function isKnownAgent(name: string): boolean {
  const lower = name.toLowerCase().trim();
  return KNOWN_AGENTS_LOWER.some(a => lower === a || lower.includes(a));
}

/**
 * Extract client names from the deal name.
 * Deal names follow patterns like:
 * - "Hillside Residences - Munawar" → client is "Munawar"
 * - "Aaron/Babar" → clients are "Aaron" and "Babar"
 * - "Alina/Vairavel" → clients are "Alina" and "Vairavel"
 * - "Jerome/Keith" → clients are "Jerome" and "Keith"
 */
export function extractClientsFromDealName(dealName: string, subItemNames: string[]): string[] {
  if (!dealName) return [];

  const subNamesLower = subItemNames.map(s => s.toLowerCase().trim());
  const clients: string[] = [];

  // Pattern 1: "Property - ClientName"
  if (dealName.includes(" - ")) {
    const parts = dealName.split(" - ");
    const namePart = parts.slice(1).join(" - ").trim();
    if (namePart && !isKnownAgent(namePart) && !isCompanyName(namePart)) {
      // Could be "Client1/Client2"
      const subNames = namePart.split("/").map(n => n.trim()).filter(Boolean);
      for (const n of subNames) {
        if (!isKnownAgent(n) && !isCompanyName(n)) {
          clients.push(n);
        }
      }
    }
  }

  // Pattern 2: "Name1/Name2" (no property prefix)
  if (clients.length === 0 && dealName.includes("/")) {
    const parts = dealName.split("/").map(n => n.trim()).filter(Boolean);
    for (const n of parts) {
      // If this name is NOT in sub-items, it's likely a client
      if (!subNamesLower.includes(n.toLowerCase()) && !isKnownAgent(n) && !isCompanyName(n)) {
        clients.push(n);
      }
    }
  }

  // Pattern 3: Single name that's not a known agent
  if (clients.length === 0) {
    const cleaned = dealName.replace(/^[A-Za-z\s]+ - /, "").trim();
    if (cleaned && !isKnownAgent(cleaned) && !isCompanyName(cleaned) && cleaned.length < 100) {
      clients.push(cleaned);
    }
  }

  return clients;
}

interface RooksItem {
  id: string;
  name: string;
  created_at?: string;
  updated_at?: string;
  column_values?: Record<string, any>;
  subitems?: Array<{
    id: string;
    name: string;
    created_at?: string;
    updated_at?: string;
    column_values?: Record<string, any>;
  }>;
}

export async function importRooksDeals(dataPath: string): Promise<{
  dealsCreated: number;
  participantsCreated: number;
  clientsIdentified: number;
  agentsFound: number;
}> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const raw = fs.readFileSync(dataPath, "utf-8");
  const items: RooksItem[] = JSON.parse(raw);

  let dealsCreated = 0;
  let participantsCreated = 0;
  let clientsIdentified = 0;
  let agentsFound = 0;

  // Clear existing deals data for fresh import
  await db.delete(dealParticipants);
  await db.delete(deals);

  for (const item of items) {
    const cv = item.column_values || {};
    const mondayItemId = parseInt(item.id, 10);
    const dealName = item.name || "";
    const propertyCode = cv.unit_code_mkn4czv || null;
    const sellingPrice = cv.numbers_mkn4xefa ? Math.round(parseFloat(cv.numbers_mkn4xefa)) : null;
    const dealStatus = cv.status || null;
    const dealType = cv.status_1_mkn4vp5c || null;
    // color_mkngtyxj can be an object with index/changed_at or a plain string
    // Monday.com color columns use index to represent labels
    const MONTH_INDEX_MAP: Record<number, string> = {
      0: 'January', 1: 'February', 2: 'March', 3: 'April', 4: 'May', 5: 'June',
      6: 'July', 7: 'August', 8: 'September', 9: 'October', 10: 'November', 11: 'December'
    };
    const rawMonth = cv.color_mkngtyxj;
    let transactionMonth: string | null = null;
    if (typeof rawMonth === 'string') {
      transactionMonth = rawMonth;
    } else if (typeof rawMonth === 'object' && rawMonth !== null) {
      transactionMonth = rawMonth.label || rawMonth.text || MONTH_INDEX_MAP[rawMonth.index] || null;
    }
    const rawYear = cv.color_mknhwxa9;
    let transactionYear: string | null = null;
    if (typeof rawYear === 'string') {
      transactionYear = rawYear;
    } else if (typeof rawYear === 'object' && rawYear !== null) {
      transactionYear = rawYear.label || rawYear.text || (rawYear.index != null ? String(rawYear.index) : null);
    }
    const dateTransacted = cv.dup__of_date_transacted_mkn4bspq || cv.date_1 || cv.date_mkn4pbfa || null;
    const notes = cv.text_mkn41nqx || null;

    // Calculate total commission from sub-items
    const subs = item.subitems || [];
    let totalCommission = 0;
    for (const si of subs) {
      const scv = si.column_values || {};
      const amt = scv.numbers_mkn41jpg ? parseFloat(scv.numbers_mkn41jpg) : 0;
      totalCommission += amt;
    }

    // Insert deal
    const [dealResult] = await db.insert(deals).values({
      mondayItemId,
      dealName,
      propertyCode,
      sellingPrice,
      totalCommission: Math.round(totalCommission),
      dealStatus,
      dealType,
      transactionMonth,
      transactionYear,
      dateTransacted,
      notes,
      rawColumnValues: JSON.stringify(cv),
      mondayCreatedAt: item.created_at || null,
      mondayUpdatedAt: item.updated_at || null,
    });
    const dealId = dealResult.insertId;
    dealsCreated++;

    // Extract client names from deal name
    const subItemNames = subs.map(s => s.name);
    const clientNames = extractClientsFromDealName(dealName, subItemNames);

    // Insert clients as participants
    for (const clientName of clientNames) {
      await db.insert(dealParticipants).values({
        dealId,
        participantName: clientName,
        fullPersonName: clientName,
        role: "Client",
        participantType: "client",
        commissionAmount: null,
        paymentStatus: null,
      });
      participantsCreated++;
      clientsIdentified++;
    }

    // Insert sub-items as participants (agents/collaborators/company)
    for (const si of subs) {
      const scv = si.column_values || {};
      const name = si.name || "";
      // dropdown_mkn439tf can be a string or {ids: []} object
      const rawFullName = scv.dropdown_mkn439tf;
      const fullName = typeof rawFullName === 'string' ? rawFullName : 
        (typeof rawFullName === 'object' && rawFullName !== null ? (rawFullName.label || rawFullName.text || name) : name);
      // status_1_mkn4kn6d can be a string or {index, changed_at} object
      const rawRole = scv.status_1_mkn4kn6d;
      const ROLE_INDEX_MAP: Record<number, string> = {
        0: 'Buyer Agent', 1: 'Seller Agent', 2: 'Listing Agent', 3: 'Referral',
        4: 'Co-Agent', 5: 'Manager', 6: 'Company', 7: 'Agent', 8: 'Other'
      };
      let role: string | null = null;
      if (typeof rawRole === 'string') {
        role = rawRole;
      } else if (typeof rawRole === 'object' && rawRole !== null) {
        role = rawRole.label || rawRole.text || ROLE_INDEX_MAP[rawRole.index] || null;
      }
      const amount = scv.numbers_mkn41jpg ? Math.round(parseFloat(scv.numbers_mkn41jpg)) : null;
      const payStatus = typeof scv.status === 'string' ? scv.status : 
        (typeof scv.status === 'object' && scv.status !== null ? (scv.status.label || scv.status.text || null) : null);
      const subItemId = parseInt(si.id, 10);

      let pType: "client" | "agent" | "company" = "agent";
      if (isCompanyName(name)) {
        pType = "company";
      } else if (isKnownAgent(name) || isKnownAgent(fullName)) {
        pType = "agent";
        agentsFound++;
      }

      await db.insert(dealParticipants).values({
        dealId,
        mondaySubItemId: subItemId,
        participantName: name,
        fullPersonName: fullName,
        role,
        participantType: pType,
        commissionAmount: amount,
        paymentStatus: payStatus,
      });
      participantsCreated++;
    }
  }

  // Now rebuild agent statistics
  await rebuildAgentStats();

  // Tag contacts as "Client" where matched
  await tagClientsInContacts();

  return { dealsCreated, participantsCreated, clientsIdentified, agentsFound };
}

async function rebuildAgentStats() {
  const db = await getDb();
  if (!db) return;

  // Clear existing agents
  await db.delete(agents);

  // Get all unique agent/company participants with their stats
  const agentStats = await db.execute(sql`
    SELECT 
      dp.participantName as name,
      dp.participantType,
      COUNT(DISTINCT dp.dealId) as totalDeals,
      COALESCE(SUM(d.sellingPrice), 0) as totalSalesVolume,
      COALESCE(SUM(dp.commissionAmount), 0) as totalEarnings
    FROM deal_participants dp
    JOIN deals d ON dp.dealId = d.id
    WHERE dp.participantType IN ('agent', 'company')
    GROUP BY dp.participantName, dp.participantType
    ORDER BY totalEarnings DESC
  `);

  const rows = (agentStats as any)[0] || [];
  for (const row of rows) {
    const totalDeals = Number(row.totalDeals) || 0;
    const totalSalesVolume = Number(row.totalSalesVolume) || 0;
    const totalEarnings = Number(row.totalEarnings) || 0;
    await db.insert(agents).values({
      name: row.name,
      totalDeals,
      totalSalesVolume,
      totalEarnings,
      avgDealSize: totalDeals > 0 ? Math.round(totalSalesVolume / totalDeals) : 0,
      isCompany: row.participantType === "company",
      isActive: true,
    });
  }
}

async function tagClientsInContacts() {
  const db = await getDb();
  if (!db) return;

  // Get all client names from deal_participants
  const clientRows = await db.execute(sql`
    SELECT DISTINCT participantName FROM deal_participants WHERE participantType = 'client'
  `);
  const clients = ((clientRows as any)[0] || []).map((r: any) => r.participantName);

  // For each client, try to find matching contact and add "Client" tag
  for (const clientName of clients) {
    if (!clientName) continue;
    await db.execute(sql`
      UPDATE contacts 
      SET tags = CASE 
        WHEN tags IS NULL OR tags = '' THEN 'Client'
        WHEN tags NOT LIKE '%Client%' THEN CONCAT(tags, ',Client')
        ELSE tags
      END
      WHERE fullName LIKE ${`%${clientName}%`}
    `);
  }
}

// Query helpers for the deals/agents pages
export async function getDealsStats() {
  const db = await getDb();
  if (!db) return null;

  const result = await db.execute(sql`
    SELECT 
      COUNT(*) as totalDeals,
      COUNT(CASE WHEN dealStatus = 'Account closed' THEN 1 END) as closedDeals,
      COUNT(CASE WHEN dealStatus = 'MOU / Transfer Stage' THEN 1 END) as mouDeals,
      COUNT(CASE WHEN dealStatus = 'Introduction' THEN 1 END) as introDeals,
      COALESCE(SUM(sellingPrice), 0) as totalSalesVolume,
      COALESCE(SUM(totalCommission), 0) as totalCommission,
      COALESCE(AVG(sellingPrice), 0) as avgDealSize,
      COUNT(DISTINCT propertyCode) as uniqueProperties
    FROM deals
  `);
  return ((result as any)[0] || [])[0] || {};
}

export async function getDealsByYearMonth() {
  const db = await getDb();
  if (!db) return [];

  const result = await db.execute(sql`
    SELECT 
      transactionYear as year,
      transactionMonth as month,
      COUNT(*) as dealCount,
      COALESCE(SUM(sellingPrice), 0) as salesVolume,
      COALESCE(SUM(totalCommission), 0) as commission
    FROM deals
    WHERE transactionYear IS NOT NULL
    GROUP BY transactionYear, transactionMonth
    ORDER BY transactionYear DESC, 
      FIELD(transactionMonth, 'January','February','March','April','May','June',
        'July','August','September','October','November','December') DESC
  `);
  return (result as any)[0] || [];
}

export async function getDealsList(filters: {
  status?: string;
  year?: string;
  month?: string;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  const db = await getDb();
  if (!db) return { deals: [], total: 0 };

  const conditions: string[] = ["1=1"];
  if (filters.status) conditions.push(`dealStatus = '${filters.status}'`);
  if (filters.year) conditions.push(`transactionYear = '${filters.year}'`);
  if (filters.month) conditions.push(`transactionMonth = '${filters.month}'`);
  if (filters.search) conditions.push(`(dealName LIKE '%${filters.search}%' OR propertyCode LIKE '%${filters.search}%')`);

  const where = conditions.join(" AND ");
  const limit = filters.limit || 50;
  const offset = filters.offset || 0;

  const countResult = await db.execute(sql.raw(`SELECT COUNT(*) as total FROM deals WHERE ${where}`));
  const total = Number(((countResult as any)[0] || [])[0]?.total || 0);

  const rows = await db.execute(sql.raw(
    `SELECT d.*, 
      (SELECT GROUP_CONCAT(CONCAT(dp.participantName, ':', dp.participantType, ':', COALESCE(dp.commissionAmount, 0)) SEPARATOR '|') 
       FROM deal_participants dp WHERE dp.dealId = d.id) as participants
     FROM deals d WHERE ${where} ORDER BY d.id DESC LIMIT ${limit} OFFSET ${offset}`
  ));

  return { deals: (rows as any)[0] || [], total };
}

export async function getAgentsList(filters: {
  search?: string;
  includeCompany?: boolean;
}) {
  const db = await getDb();
  if (!db) return [];

  let where = "1=1";
  if (filters.search) where += ` AND name LIKE '%${filters.search}%'`;
  if (!filters.includeCompany) where += ` AND isCompany = 0`;

  const result = await db.execute(sql.raw(
    `SELECT * FROM agents WHERE ${where} ORDER BY totalEarnings DESC`
  ));
  return (result as any)[0] || [];
}

export async function getAgentDeals(agentName: string) {
  const db = await getDb();
  if (!db) return [];

  const result = await db.execute(sql`
    SELECT d.*, dp.commissionAmount, dp.paymentStatus, dp.role
    FROM deals d
    JOIN deal_participants dp ON dp.dealId = d.id
    WHERE dp.participantName = ${agentName}
    ORDER BY d.transactionYear DESC, d.id DESC
  `);
  return (result as any)[0] || [];
}

export async function getAgentMonthlyBreakdown(agentName: string) {
  const db = await getDb();
  if (!db) return [];

  const result = await db.execute(sql`
    SELECT 
      d.transactionYear as year,
      d.transactionMonth as month,
      COUNT(*) as dealCount,
      COALESCE(SUM(d.sellingPrice), 0) as salesVolume,
      COALESCE(SUM(dp.commissionAmount), 0) as earnings
    FROM deals d
    JOIN deal_participants dp ON dp.dealId = d.id
    WHERE dp.participantName = ${agentName}
    AND d.transactionYear IS NOT NULL
    GROUP BY d.transactionYear, d.transactionMonth
    ORDER BY d.transactionYear DESC
  `);
  return (result as any)[0] || [];
}

export async function getClientsList(filters: {
  search?: string;
  limit?: number;
  offset?: number;
}) {
  const db = await getDb();
  if (!db) return { clients: [], total: 0 };

  let where = "participantType = 'client'";
  if (filters.search) where += ` AND (participantName LIKE '%${filters.search}%' OR fullPersonName LIKE '%${filters.search}%')`;
  const limit = filters.limit || 50;
  const offset = filters.offset || 0;

  const countResult = await db.execute(sql.raw(
    `SELECT COUNT(DISTINCT participantName) as total FROM deal_participants WHERE ${where}`
  ));
  const total = Number(((countResult as any)[0] || [])[0]?.total || 0);

  const rows = await db.execute(sql.raw(
    `SELECT 
      dp.participantName,
      COUNT(DISTINCT dp.dealId) as dealCount,
      COALESCE(SUM(d.sellingPrice), 0) as totalVolume,
      GROUP_CONCAT(DISTINCT d.dealStatus) as dealStatuses,
      GROUP_CONCAT(DISTINCT d.propertyCode SEPARATOR ', ') as properties
    FROM deal_participants dp
    JOIN deals d ON dp.dealId = d.id
    WHERE ${where}
    GROUP BY dp.participantName
    ORDER BY totalVolume DESC
    LIMIT ${limit} OFFSET ${offset}`
  ));

  return { clients: (rows as any)[0] || [], total };
}

// ═══════════════════════════════════════════════════════════════════════
// Agent Deduplication & Merge
// ═══════════════════════════════════════════════════════════════════════

import { agentMerges } from "../drizzle/schema";

/**
 * Levenshtein distance for fuzzy name matching.
 */
function levenshtein(a: string, b: string): number {
  const la = a.length, lb = b.length;
  const dp = Array.from({ length: la + 1 }, () => Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[la][lb];
}

/**
 * Normalize agent name for comparison: lowercase, trim, remove special chars.
 */
function normalizeName(name: string): string {
  return name.toLowerCase().trim()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Check if two names are likely duplicates using multiple strategies:
 * 1. Exact normalized match
 * 2. One name is a prefix/substring of the other
 * 3. Levenshtein distance <= 2 (typos like Gibarn → Gibran)
 * 4. First name match (Irfan == Irfan Zafar)
 * 5. Slash-separated names contain the other (Irfan/Gibran contains Irfan)
 */
function areLikelyDuplicates(nameA: string, nameB: string): { match: boolean; reason: string; confidence: number } {
  const normA = normalizeName(nameA);
  const normB = normalizeName(nameB);

  // Exact match
  if (normA === normB) {
    return { match: true, reason: "Exact match", confidence: 100 };
  }

  // One is a prefix of the other (e.g., "Irfan" vs "Irfan Zafar")
  const wordsA = normA.split(' ');
  const wordsB = normB.split(' ');
  if (wordsA[0] === wordsB[0] && (wordsA.length === 1 || wordsB.length === 1)) {
    return { match: true, reason: `First name match: "${wordsA[0]}"`, confidence: 85 };
  }

  // Substring match for short names (e.g., "Umer" in "Umer Ali")
  if (normA.length >= 3 && normB.startsWith(normA + ' ')) {
    return { match: true, reason: `"${nameA}" is first name of "${nameB}"`, confidence: 85 };
  }
  if (normB.length >= 3 && normA.startsWith(normB + ' ')) {
    return { match: true, reason: `"${nameB}" is first name of "${nameA}"`, confidence: 85 };
  }

  // Levenshtein distance for typos (Gibarn → Gibran, Markerting → Marketing)
  if (normA.length >= 4 && normB.length >= 4) {
    const dist = levenshtein(normA, normB);
    const maxLen = Math.max(normA.length, normB.length);
    if (dist <= 1) {
      return { match: true, reason: `Typo (edit distance ${dist})`, confidence: 90 };
    }
    if (dist <= 2 && maxLen >= 5) {
      return { match: true, reason: `Likely typo (edit distance ${dist})`, confidence: 75 };
    }
  }

  // Slash-separated names (Irfan/Gibran contains Irfan or Gibran)
  if (normA.includes('/') || normB.includes('/')) {
    const partsA = normA.split('/').map(s => s.trim());
    const partsB = normB.split('/').map(s => s.trim());
    for (const pa of partsA) {
      if (pa === normB || normB.startsWith(pa + ' ') || pa.startsWith(normB + ' ')) {
        return { match: true, reason: `Slash name contains "${nameB}"`, confidence: 70 };
      }
    }
    for (const pb of partsB) {
      if (pb === normA || normA.startsWith(pb + ' ') || pb.startsWith(normA + ' ')) {
        return { match: true, reason: `Slash name contains "${nameA}"`, confidence: 70 };
      }
    }
  }

  // Company name variations (RealCo, RealCO Capital, Realco Capital Real Estate)
  const companyRoots = ['realco', 'kickback', 'hns'];
  for (const root of companyRoots) {
    if (normA.includes(root) && normB.includes(root)) {
      return { match: true, reason: `Same company root: "${root}"`, confidence: 80 };
    }
  }

  return { match: false, reason: "", confidence: 0 };
}

export interface DuplicateGroup {
  primaryAgent: { id: number; name: string; totalDeals: number; totalEarnings: number; isCompany: boolean };
  duplicates: Array<{
    agent: { id: number; name: string; totalDeals: number; totalEarnings: number; isCompany: boolean };
    reason: string;
    confidence: number;
  }>;
  combinedDeals: number;
  combinedEarnings: number;
}

/**
 * Detect duplicate agent groups using fuzzy matching.
 */
export async function detectDuplicateAgents(): Promise<DuplicateGroup[]> {
  const db = await getDb();
  if (!db) return [];

  const result = await db.execute(sql`
    SELECT id, name, totalDeals, totalSalesVolume, totalEarnings, isCompany 
    FROM agents ORDER BY totalEarnings DESC
  `);
  const allAgents = ((result as any)[0] || []).map((r: any) => ({
    id: Number(r.id),
    name: r.name as string,
    totalDeals: Number(r.totalDeals),
    totalEarnings: Number(r.totalEarnings),
    isCompany: Boolean(r.isCompany),
  }));

  const groups: DuplicateGroup[] = [];
  const assigned = new Set<number>();

  for (let i = 0; i < allAgents.length; i++) {
    const primary = allAgents[i];
    if (assigned.has(primary.id)) continue;

    const duplicates: DuplicateGroup['duplicates'] = [];

    for (let j = i + 1; j < allAgents.length; j++) {
      const candidate = allAgents[j];
      if (assigned.has(candidate.id)) continue;

      const result = areLikelyDuplicates(primary.name, candidate.name);
      if (result.match) {
        duplicates.push({
          agent: candidate,
          reason: result.reason,
          confidence: result.confidence,
        });
        assigned.add(candidate.id);
      }
    }

    if (duplicates.length > 0) {
      assigned.add(primary.id);
      const combinedDeals = primary.totalDeals + duplicates.reduce((s, d) => s + d.agent.totalDeals, 0);
      const combinedEarnings = primary.totalEarnings + duplicates.reduce((s, d) => s + d.agent.totalEarnings, 0);
      groups.push({
        primaryAgent: primary,
        duplicates,
        combinedDeals,
        combinedEarnings,
      });
    }
  }

  return groups;
}

/**
 * Merge duplicate agents: move all deal_participants from secondary agents to the primary agent,
 * delete the secondary agent records, and recalculate the primary agent's stats.
 */
export async function mergeAgents(
  primaryAgentId: number,
  mergeAgentIds: number[]
): Promise<{ dealsMoved: number; agentsRemoved: number }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Get the primary agent name
  const primaryResult = await db.execute(sql`SELECT name FROM agents WHERE id = ${primaryAgentId}`);
  const primaryName = ((primaryResult as any)[0] || [])[0]?.name;
  if (!primaryName) throw new Error(`Primary agent ID ${primaryAgentId} not found`);

  let totalDealsMoved = 0;

  for (const mergeId of mergeAgentIds) {
    // Get the merge agent name
    const mergeResult = await db.execute(sql`SELECT name FROM agents WHERE id = ${mergeId}`);
    const mergeName = ((mergeResult as any)[0] || [])[0]?.name;
    if (!mergeName) continue;

    // Count deals being moved
    const countResult = await db.execute(sql`
      SELECT COUNT(DISTINCT dealId) as cnt FROM deal_participants WHERE participantName = ${mergeName}
    `);
    const dealsMoved = Number(((countResult as any)[0] || [])[0]?.cnt || 0);

    // Update all deal_participants from the merged agent to the primary agent name
    await db.execute(sql`
      UPDATE deal_participants 
      SET participantName = ${primaryName}
      WHERE participantName = ${mergeName}
    `);

    // Record the merge in audit trail
    await db.insert(agentMerges).values({
      primaryAgentId,
      primaryAgentName: primaryName,
      mergedAgentId: mergeId,
      mergedAgentName: mergeName,
      dealsMoved,
    });

    // Delete the merged agent
    await db.execute(sql`DELETE FROM agents WHERE id = ${mergeId}`);

    totalDealsMoved += dealsMoved;
  }

  // Recalculate the primary agent's stats
  const statsResult = await db.execute(sql`
    SELECT 
      COUNT(DISTINCT dp.dealId) as totalDeals,
      COALESCE(SUM(d.sellingPrice), 0) as totalSalesVolume,
      COALESCE(SUM(dp.commissionAmount), 0) as totalEarnings
    FROM deal_participants dp
    JOIN deals d ON dp.dealId = d.id
    WHERE dp.participantName = ${primaryName}
  `);
  const stats = ((statsResult as any)[0] || [])[0] || {};
  const totalDeals = Number(stats.totalDeals) || 0;
  const totalSalesVolume = Number(stats.totalSalesVolume) || 0;
  const totalEarnings = Number(stats.totalEarnings) || 0;

  await db.execute(sql`
    UPDATE agents SET 
      totalDeals = ${totalDeals},
      totalSalesVolume = ${totalSalesVolume},
      totalEarnings = ${totalEarnings},
      avgDealSize = ${totalDeals > 0 ? Math.round(totalSalesVolume / totalDeals) : 0}
    WHERE id = ${primaryAgentId}
  `);

  return { dealsMoved: totalDealsMoved, agentsRemoved: mergeAgentIds.length };
}

/**
 * Get merge history for audit trail.
 */
export async function getMergeHistory(): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];

  const result = await db.execute(sql`
    SELECT * FROM agent_merges ORDER BY mergedAt DESC LIMIT 100
  `);
  return (result as any)[0] || [];
}

// ═══════════════════════════════════════════════════════════════════════
// Deals Page v2: Filtered Stats, Breakdowns, Payment Tracking
// ═══════════════════════════════════════════════════════════════════════

/**
 * Get deals stats filtered by year and/or month, including Paid/Unpaid breakdown.
 */
export async function getFilteredDealsStats(filters: {
  year?: string;
  month?: string;
}) {
  const db = await getDb();
  if (!db) return null;

  const conditions: string[] = ["1=1"];
  if (filters.year) conditions.push(`d.transactionYear = '${filters.year}'`);
  if (filters.month) conditions.push(`d.transactionMonth = '${filters.month}'`);
  const where = conditions.join(" AND ");

  const result = await db.execute(sql.raw(`
    SELECT 
      COUNT(*) as totalDeals,
      COUNT(CASE WHEN d.dealStatus = 'Account closed' THEN 1 END) as closedDeals,
      COUNT(CASE WHEN d.dealStatus = 'MOU / Transfer Stage' THEN 1 END) as mouDeals,
      COUNT(CASE WHEN d.dealStatus = 'Introduction' THEN 1 END) as introDeals,
      COALESCE(SUM(d.sellingPrice), 0) as totalSalesVolume,
      COALESCE(SUM(d.totalCommission), 0) as totalCommission,
      COALESCE(AVG(d.sellingPrice), 0) as avgDealSize,
      COUNT(DISTINCT d.propertyCode) as uniqueProperties
    FROM deals d
    WHERE ${where}
  `));
  const row = ((result as any)[0] || [])[0] || {};

  // Get Paid / Unpaid breakdown from deal_participants
  const payResult = await db.execute(sql.raw(`
    SELECT 
      COALESCE(SUM(CASE WHEN dp.paymentStatus = 'Paid' THEN dp.commissionAmount ELSE 0 END), 0) as totalPaid,
      COALESCE(SUM(CASE WHEN dp.paymentStatus = 'Not Paid' THEN dp.commissionAmount ELSE 0 END), 0) as totalUnpaid,
      COALESCE(SUM(CASE WHEN dp.paymentStatus IS NULL OR dp.paymentStatus NOT IN ('Paid', 'Not Paid') THEN dp.commissionAmount ELSE 0 END), 0) as totalPending,
      COUNT(CASE WHEN dp.paymentStatus = 'Paid' THEN 1 END) as paidCount,
      COUNT(CASE WHEN dp.paymentStatus = 'Not Paid' THEN 1 END) as unpaidCount
    FROM deal_participants dp
    JOIN deals d ON dp.dealId = d.id
    WHERE dp.participantType IN ('agent', 'company')
    AND ${where}
  `));
  const payRow = ((payResult as any)[0] || [])[0] || {};

  return { ...row, ...payRow };
}

/**
 * Get year-wise breakdown with deal counts, volume, commission, paid/unpaid.
 */
export async function getYearWiseBreakdown() {
  const db = await getDb();
  if (!db) return [];

  const result = await db.execute(sql`
    SELECT 
      d.transactionYear as year,
      COUNT(*) as dealCount,
      COALESCE(SUM(d.sellingPrice), 0) as salesVolume,
      COALESCE(SUM(d.totalCommission), 0) as commission,
      COALESCE(SUM(CASE WHEN dp_agg.paidAmount IS NOT NULL THEN dp_agg.paidAmount ELSE 0 END), 0) as paidAmount,
      COALESCE(SUM(CASE WHEN dp_agg.unpaidAmount IS NOT NULL THEN dp_agg.unpaidAmount ELSE 0 END), 0) as unpaidAmount
    FROM deals d
    LEFT JOIN (
      SELECT dealId,
        SUM(CASE WHEN paymentStatus = 'Paid' THEN commissionAmount ELSE 0 END) as paidAmount,
        SUM(CASE WHEN paymentStatus = 'Not Paid' THEN commissionAmount ELSE 0 END) as unpaidAmount
      FROM deal_participants
      WHERE participantType IN ('agent', 'company')
      GROUP BY dealId
    ) dp_agg ON dp_agg.dealId = d.id
    WHERE d.transactionYear IS NOT NULL
    GROUP BY d.transactionYear
    ORDER BY d.transactionYear ASC
  `);
  return (result as any)[0] || [];
}

/**
 * Get area-wise breakdown from propertyCode field.
 */
export async function getAreaWiseBreakdown(filters: { year?: string; month?: string }) {
  const db = await getDb();
  if (!db) return [];

  const conditions: string[] = ["d.propertyCode IS NOT NULL", "d.propertyCode != ''"];
  if (filters.year) conditions.push(`d.transactionYear = '${filters.year}'`);
  if (filters.month) conditions.push(`d.transactionMonth = '${filters.month}'`);
  const where = conditions.join(" AND ");

  const result = await db.execute(sql.raw(`
    SELECT 
      d.propertyCode as area,
      COUNT(*) as dealCount,
      COALESCE(SUM(d.sellingPrice), 0) as salesVolume,
      COALESCE(SUM(d.totalCommission), 0) as commission
    FROM deals d
    WHERE ${where}
    GROUP BY d.propertyCode
    ORDER BY dealCount DESC
    LIMIT 30
  `));
  return (result as any)[0] || [];
}

/**
 * Get source-wise (deal type) breakdown.
 */
export async function getSourceWiseBreakdown(filters: { year?: string; month?: string }) {
  const db = await getDb();
  if (!db) return [];

  const conditions: string[] = ["1=1"];
  if (filters.year) conditions.push(`d.transactionYear = '${filters.year}'`);
  if (filters.month) conditions.push(`d.transactionMonth = '${filters.month}'`);
  const where = conditions.join(" AND ");

  const result = await db.execute(sql.raw(`
    SELECT 
      COALESCE(d.dealType, 'Unclassified') as source,
      COUNT(*) as dealCount,
      COALESCE(SUM(d.sellingPrice), 0) as salesVolume,
      COALESCE(SUM(d.totalCommission), 0) as commission
    FROM deals d
    WHERE ${where}
    GROUP BY COALESCE(d.dealType, 'Unclassified')
    ORDER BY dealCount DESC
  `));
  return (result as any)[0] || [];
}

/**
 * Get status-wise breakdown.
 */
export async function getStatusWiseBreakdown(filters: { year?: string; month?: string }) {
  const db = await getDb();
  if (!db) return [];

  const conditions: string[] = ["1=1"];
  if (filters.year) conditions.push(`d.transactionYear = '${filters.year}'`);
  if (filters.month) conditions.push(`d.transactionMonth = '${filters.month}'`);
  const where = conditions.join(" AND ");

  const result = await db.execute(sql.raw(`
    SELECT 
      COALESCE(d.dealStatus, 'Unknown') as status,
      COUNT(*) as dealCount,
      COALESCE(SUM(d.sellingPrice), 0) as salesVolume,
      COALESCE(SUM(d.totalCommission), 0) as commission
    FROM deals d
    WHERE ${where}
    GROUP BY COALESCE(d.dealStatus, 'Unknown')
    ORDER BY dealCount DESC
  `));
  return (result as any)[0] || [];
}

/**
 * Get available years and months for the timeline navigation.
 */
export async function getAvailableYearsMonths() {
  const db = await getDb();
  if (!db) return { years: [], monthsByYear: {} };

  const result = await db.execute(sql`
    SELECT DISTINCT transactionYear as year, transactionMonth as month, COUNT(*) as cnt
    FROM deals
    WHERE transactionYear IS NOT NULL
    GROUP BY transactionYear, transactionMonth
    ORDER BY transactionYear ASC,
      FIELD(transactionMonth, 'January','February','March','April','May','June',
        'July','August','September','October','November','December') ASC
  `);
  const rows = (result as any)[0] || [];

  const years: string[] = [];
  const monthsByYear: Record<string, Array<{ month: string; count: number }>> = {};

  for (const row of rows) {
    const year = row.year as string;
    const month = row.month as string;
    if (!years.includes(year)) years.push(year);
    if (!monthsByYear[year]) monthsByYear[year] = [];
    if (month) {
      monthsByYear[year].push({ month, count: Number(row.cnt) });
    }
  }

  return { years, monthsByYear };
}

/**
 * Get per-agent stats with Paid/Unpaid breakdown.
 */
export async function getAgentsWithPaymentBreakdown(filters: {
  search?: string;
  includeCompany?: boolean;
}) {
  const db = await getDb();
  if (!db) return [];

  let where = "dp.participantType IN ('agent', 'company')";
  if (filters.search) where += ` AND dp.participantName LIKE '%${filters.search}%'`;
  if (!filters.includeCompany) where += ` AND dp.participantType != 'company'`;

  const result = await db.execute(sql.raw(`
    SELECT 
      a.id,
      a.name,
      a.isCompany,
      a.agentRole,
      a.agentCategory,
      COALESCE(pay.uniqueDeals, 0) as totalDeals,
      COALESCE(pay.totalVolume, 0) as totalSalesVolume,
      COALESCE(pay.totalEarnings, 0) as totalEarnings,
      CASE WHEN COALESCE(pay.uniqueDeals, 0) > 0 THEN ROUND(COALESCE(pay.totalVolume, 0) / pay.uniqueDeals) ELSE 0 END as avgDealSize,
      COALESCE(pay.paidAmount, 0) as paidAmount,
      COALESCE(pay.unpaidAmount, 0) as unpaidAmount,
      COALESCE(pay.pendingAmount, 0) as pendingAmount,
      COALESCE(pay.paidCount, 0) as paidCount,
      COALESCE(pay.unpaidCount, 0) as unpaidCount
    FROM agents a
    LEFT JOIN (
      SELECT 
        dp.participantName,
        COUNT(DISTINCT dp.dealId) as uniqueDeals,
        SUM(DISTINCT CASE WHEN d.sellingPrice IS NOT NULL THEN d.sellingPrice ELSE 0 END) as totalVolume,
        SUM(dp.commissionAmount) as totalEarnings,
        SUM(CASE WHEN dp.paymentStatus = 'Paid' THEN dp.commissionAmount ELSE 0 END) as paidAmount,
        SUM(CASE WHEN dp.paymentStatus = 'Not Paid' THEN dp.commissionAmount ELSE 0 END) as unpaidAmount,
        SUM(CASE WHEN dp.paymentStatus IS NULL OR dp.paymentStatus NOT IN ('Paid', 'Not Paid') THEN dp.commissionAmount ELSE 0 END) as pendingAmount,
        COUNT(CASE WHEN dp.paymentStatus = 'Paid' THEN 1 END) as paidCount,
        COUNT(CASE WHEN dp.paymentStatus = 'Not Paid' THEN 1 END) as unpaidCount
      FROM deal_participants dp
      JOIN deals d ON d.id = dp.dealId
      WHERE dp.participantName IS NOT NULL
      GROUP BY dp.participantName
    ) pay ON pay.participantName = a.name
    WHERE 1=1
    ${filters.search ? `AND a.name LIKE '%${filters.search}%'` : ''}
    ${!filters.includeCompany ? 'AND a.isCompany = 0' : ''}
    ORDER BY COALESCE(pay.totalEarnings, a.totalEarnings) DESC
  `));
  return (result as any)[0] || [];
}

// ─── Agent Role Management ─────────────────────────────────────────
export async function updateAgentRole(agentId: number, agentRole: string, agentCategory: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.execute(sql`
    UPDATE agents SET agentRole = ${agentRole}, agentCategory = ${agentCategory} WHERE id = ${agentId}
  `);
  return { success: true };
}

// ─── Update Participant Type ───────────────────────────────────────
export async function updateParticipantType(participantId: number, participantType: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.execute(sql`
    UPDATE deal_participants SET participantType = ${participantType} WHERE id = ${participantId}
  `);
  return { success: true };
}

// ─── Client Matching Functions ─────────────────────────────────────
/**
 * Get all network contacts for client matching
 */
export async function getNetworkContactsForMatching() {
  const db = await getDb();
  if (!db) return [];

  const results = await db.execute(sql`
    SELECT id, fullName, phoneNormalized, emailNormalized, tags, sourceBoard
    FROM contacts
    WHERE isMerged = 0 AND fullName IS NOT NULL AND fullName != ''
    ORDER BY fullName
  `);
  return (results as any)[0] as Array<{
    id: number;
    fullName: string;
    phoneNormalized: string | null;
    emailNormalized: string | null;
    tags: string | null;
    sourceBoard: string | null;
  }>;
}

/**
 * Get matched clients with their deal history and stats
 */
export async function getMatchedClients() {
  const db = await getDb();
  if (!db) return [];

  const results = await db.execute(sql`
    SELECT 
      c.id as contactId,
      c.fullName as contactName,
      c.phoneNormalized,
      c.emailNormalized,
      c.tags,
      c.sourceBoard,
      COUNT(DISTINCT dp.dealId) as totalDeals,
      (
        SELECT SUM(d2.sellingPrice)
        FROM deals d2
        INNER JOIN deal_participants dp2 ON dp2.dealId = d2.id
        WHERE dp2.matchedContactId = c.id AND dp2.participantType = 'client'
      ) as totalVolume,
      GROUP_CONCAT(DISTINCT d.propertyCode ORDER BY d.transactionYear DESC, d.transactionMonth DESC SEPARATOR ', ') as properties,
      MAX(CONCAT(d.transactionYear, '-', LPAD(d.transactionMonth, 2, '0'))) as lastDealDate
    FROM contacts c
    INNER JOIN deal_participants dp ON dp.matchedContactId = c.id
    INNER JOIN deals d ON dp.dealId = d.id
    WHERE c.isMerged = 0 AND dp.participantType = 'client'
    GROUP BY c.id, c.fullName, c.phoneNormalized, c.emailNormalized, c.tags, c.sourceBoard
    ORDER BY totalDeals DESC, totalVolume DESC
  `);
  return (results as any)[0] as Array<{
    contactId: number;
    contactName: string;
    phoneNormalized: string | null;
    emailNormalized: string | null;
    tags: string | null;
    sourceBoard: string | null;
    totalDeals: number;
    totalVolume: number | null;
    properties: string | null;
    lastDealDate: string | null;
  }>;
}

/**
 * Get deal history for a specific client contact
 */
export async function getClientDealHistory(contactId: number) {
  const db = await getDb();
  if (!db) return [];

  const results = await db.execute(sql`
    SELECT 
      d.id,
      d.propertyCode,
      d.sellingPrice,
      d.totalCommission,
      d.transactionYear,
      d.transactionMonth,
      d.dealStatus as transactionStatus,
      dp.participantName as clientNameInDeal,
      GROUP_CONCAT(
        DISTINCT CONCAT(dp2.participantName, ' (', dp2.participantType, ')')
        ORDER BY dp2.participantType, dp2.participantName
        SEPARATOR ', '
      ) as otherParticipants
    FROM deals d
    INNER JOIN deal_participants dp ON dp.dealId = d.id AND dp.matchedContactId = ${contactId} AND dp.participantType = 'client'
    LEFT JOIN deal_participants dp2 ON dp2.dealId = d.id AND dp2.id != dp.id
    GROUP BY d.id, d.propertyCode, d.sellingPrice, d.totalCommission, d.transactionYear, d.transactionMonth, d.dealStatus, dp.participantName
    ORDER BY d.transactionYear DESC, d.transactionMonth DESC
  `);
  return (results as any)[0] as Array<{
    id: number;
    propertyCode: string | null;
    sellingPrice: number | null;
    totalCommission: number | null;
    transactionYear: number | null;
    transactionMonth: number | null;
    transactionStatus: string | null;
    clientNameInDeal: string | null;
    otherParticipants: string | null;
  }>;
}

/**
 * Update matchedContactId for a deal participant
 */
export async function linkDealParticipantToContact(participantId: number, contactId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.execute(sql`
    UPDATE deal_participants
    SET matchedContactId = ${contactId}
    WHERE id = ${participantId}
  `);
}

/**
 * Tag a contact as "Client" if not already tagged
 */
export async function tagContactAsClient(contactId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.execute(sql`
    UPDATE contacts
    SET tags = CASE
      WHEN tags IS NULL OR tags = '' THEN 'Client'
      WHEN tags NOT LIKE '%Client%' THEN CONCAT(tags, ', Client')
      ELSE tags
    END
    WHERE id = ${contactId}
  `);
}
