import { ENV } from "./_core/env";

interface DatabricksResult {
  columns: string[];
  rows: any[][];
  rowCount: number;
}

export async function queryDatabricks(sql: string): Promise<DatabricksResult> {
  const { databricksHost, databricksToken, databricksWarehouseId } = ENV;
  if (!databricksHost || !databricksToken || !databricksWarehouseId) {
    throw new Error("Databricks credentials not configured");
  }

  const url = `https://${databricksHost}/api/2.0/sql/statements`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${databricksToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      statement: sql,
      warehouse_id: databricksWarehouseId,
      wait_timeout: "50s",
    }),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Databricks API error ${resp.status}: ${text}`);
  }

  const data = await resp.json();

  if (data.status?.state === "FAILED") {
    throw new Error(`Databricks query failed: ${data.status?.error?.message || "Unknown error"}`);
  }

  if (data.status?.state === "PENDING" || data.status?.state === "RUNNING") {
    return await pollStatement(data.statement_id);
  }

  const columns = (data.manifest?.schema?.columns || []).map((c: any) => c.name);
  const rows = data.result?.data_array || [];
  return { columns, rows, rowCount: data.manifest?.total_row_count || rows.length };
}

async function pollStatement(statementId: string): Promise<DatabricksResult> {
  const { databricksHost, databricksToken } = ENV;
  const url = `https://${databricksHost}/api/2.0/sql/statements/${statementId}`;

  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${databricksToken}` },
    });
    const data = await resp.json();

    if (data.status?.state === "SUCCEEDED") {
      const columns = (data.manifest?.schema?.columns || []).map((c: any) => c.name);
      const rows = data.result?.data_array || [];
      return { columns, rows, rowCount: data.manifest?.total_row_count || rows.length };
    }
    if (data.status?.state === "FAILED") {
      throw new Error(`Databricks query failed: ${data.status?.error?.message}`);
    }
  }
  throw new Error("Databricks query timed out after 60s");
}

function esc(s: string) {
  return s.replace(/'/g, "''");
}

const DEFAULT_CATALOG = "gold";
const DEFAULT_SCHEMA = "realco";
const databricksCatalog = ENV.databricksCatalog || DEFAULT_CATALOG;
const databricksSchema = ENV.databricksSchema || DEFAULT_SCHEMA;
const databricksNamespace = `${databricksCatalog}.${databricksSchema}`;
const table = (name: string) => `${databricksNamespace}.${name}`;

// ─── Dashboard Stats (live aggregated) ──────────────────────────────

export async function getDashboardStats() {
  const [contactCount, timelineCount, roleBreakdown, sourceBreakdown, topAreas, recentTimeline] = await Promise.all([
    queryDatabricks(`SELECT COUNT(*) as cnt FROM ${table("monday_crm_contacts")} WHERE full_name IS NOT NULL AND full_name NOT IN ('Task 1', 'Item 1')`),
    queryDatabricks(`SELECT COUNT(*) as cnt FROM ${table("monday_crm_timeline")}`),
    queryDatabricks(`SELECT roles, COUNT(*) as cnt FROM ${table("monday_crm_contacts")} WHERE roles IS NOT NULL GROUP BY roles ORDER BY cnt DESC LIMIT 10`),
    queryDatabricks(`SELECT source_boards, COUNT(*) as cnt FROM ${table("monday_crm_contacts")} WHERE source_boards IS NOT NULL GROUP BY source_boards ORDER BY cnt DESC LIMIT 25`),
    queryDatabricks(`SELECT area_name_en, COUNT(*) as cnt, ROUND(AVG(actual_worth),0) as avg_val FROM ${table("transactions")} WHERE actual_worth IS NOT NULL AND trans_group_en = 'Sales' GROUP BY area_name_en ORDER BY cnt DESC LIMIT 15`),
    queryDatabricks(`SELECT event_source_board, COUNT(*) as cnt FROM ${table("monday_crm_timeline")} GROUP BY event_source_board ORDER BY cnt DESC LIMIT 15`),
  ]);
  return { contactCount, timelineCount, roleBreakdown, sourceBreakdown, topAreas, recentTimeline };
}

export async function getTransactionStats() {
  const [totalTxns, salesByYear, salesByType, salesByArea] = await Promise.all([
    queryDatabricks(`SELECT COUNT(*) as cnt FROM ${table("transactions")}`),
    queryDatabricks(`SELECT YEAR(instance_date) as yr, COUNT(*) as cnt, ROUND(SUM(actual_worth),0) as total_val FROM ${table("transactions")} WHERE trans_group_en = 'Sales' AND instance_date IS NOT NULL AND actual_worth IS NOT NULL GROUP BY YEAR(instance_date) ORDER BY yr DESC LIMIT 10`),
    queryDatabricks(`SELECT property_type_en, COUNT(*) as cnt, ROUND(AVG(actual_worth),0) as avg_val FROM ${table("transactions")} WHERE trans_group_en = 'Sales' AND actual_worth IS NOT NULL GROUP BY property_type_en ORDER BY cnt DESC LIMIT 10`),
    queryDatabricks(`SELECT area_name_en, COUNT(*) as cnt, ROUND(AVG(actual_worth),0) as avg_val, ROUND(AVG(meter_sale_price),0) as avg_psf FROM ${table("transactions")} WHERE trans_group_en = 'Sales' AND actual_worth IS NOT NULL GROUP BY area_name_en ORDER BY cnt DESC LIMIT 30`),
  ]);
  return { totalTxns, salesByYear, salesByType, salesByArea };
}

// ─── Contacts (from Databricks enriched view) ───────────────────────

export async function getContactsFromDatabricks(opts: {
  limit?: number;
  offset?: number;
  search?: string;
  sourceBoard?: string;
  role?: string;
  hasPhone?: boolean;
  hasEmail?: boolean;
  sortBy?: string;
  sortDir?: string;
}) {
  const { limit = 50, offset = 0, search, sourceBoard, role, hasPhone, hasEmail, sortBy = "last_seen_at", sortDir = "DESC" } = opts;
  const conditions: string[] = ["full_name IS NOT NULL", "full_name NOT IN ('Task 1', 'Item 1')"];
  
  if (search) {
    const s = esc(search).toLowerCase();
    conditions.push(`(LOWER(search_blob) LIKE '%${s}%' OR LOWER(full_name) LIKE '%${s}%')`);
  }
  if (sourceBoard) conditions.push(`source_boards = '${esc(sourceBoard)}'`);
  if (role) conditions.push(`roles LIKE '%${esc(role)}%'`);
  if (hasPhone) conditions.push("primary_phone_normalized IS NOT NULL");
  if (hasEmail) conditions.push("primary_email_normalized IS NOT NULL");

  const allowedSort = ["full_name", "last_seen_at", "first_seen_at", "confidence_score", "source_boards"];
  const col = allowedSort.includes(sortBy) ? sortBy : "last_seen_at";
  const dir = sortDir === "ASC" ? "ASC" : "DESC";

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  
  const [data, countResult] = await Promise.all([
    queryDatabricks(`SELECT master_contact_id, full_name, primary_phone_normalized, primary_email_normalized, roles, current_buyer_status, current_seller_status, tags, source_boards, confidence_score, first_seen_at, last_seen_at, latest_assigned_agent FROM ${table("v_monday_crm_contact_profile_enriched")} ${where} ORDER BY ${col} ${dir} LIMIT ${limit} OFFSET ${offset}`),
    queryDatabricks(`SELECT COUNT(*) as cnt FROM ${table("v_monday_crm_contact_profile_enriched")} ${where}`),
  ]);
  
  return { data, total: parseInt(countResult.rows[0]?.[0] || "0") };
}

export async function getContactDetail(contactId: string) {
  const id = esc(contactId);
  const [contact, timeline] = await Promise.all([
    queryDatabricks(`SELECT * FROM ${table("v_monday_crm_contact_profile_enriched")} WHERE master_contact_id = '${id}'`),
    queryDatabricks(`SELECT event_id, event_timestamp, event_type, event_source_board, event_title, event_description FROM ${table("monday_crm_timeline")} WHERE master_contact_id = '${id}' ORDER BY event_timestamp DESC LIMIT 100`),
  ]);
  return { contact, timeline };
}

// ─── Source Boards (for filters) ────────────────────────────────────

export async function getSourceBoards() {
  return queryDatabricks(`SELECT source_boards as board, COUNT(*) as cnt FROM ${table("monday_crm_contacts")} WHERE source_boards IS NOT NULL GROUP BY source_boards ORDER BY cnt DESC`);
}

// ─── Timeline (by date, board, user) ────────────────────────────────

export async function getTimelineActivity(opts: {
  board?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
}) {
  const { board, dateFrom, dateTo, limit = 100 } = opts;
  const conditions: string[] = [];
  if (board) conditions.push(`event_source_board = '${esc(board)}'`);
  if (dateFrom) conditions.push(`event_timestamp >= '${esc(dateFrom)}'`);
  if (dateTo) conditions.push(`event_timestamp <= '${esc(dateTo)}'`);
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  return queryDatabricks(`SELECT event_id, master_contact_id, event_timestamp, event_type, event_source_board, event_title, event_description FROM ${table("monday_crm_timeline")} ${where} ORDER BY event_timestamp DESC LIMIT ${limit}`);
}

export async function getTimelineByMonth() {
  return queryDatabricks(`SELECT DATE_FORMAT(event_timestamp, 'yyyy-MM') as month, COUNT(*) as cnt FROM ${table("monday_crm_timeline")} WHERE event_timestamp IS NOT NULL GROUP BY DATE_FORMAT(event_timestamp, 'yyyy-MM') ORDER BY month DESC LIMIT 24`);
}

export async function getTimelineByBoard() {
  return queryDatabricks(`SELECT event_source_board, COUNT(*) as cnt FROM ${table("monday_crm_timeline")} GROUP BY event_source_board ORDER BY cnt DESC LIMIT 30`);
}

// ─── DLD Transactions ───────────────────────────────────────────────

export async function getTransactions(opts: {
  area?: string;
  transGroup?: string;
  propertyType?: string;
  dateFrom?: string;
  dateTo?: string;
  minValue?: number;
  maxValue?: number;
  rooms?: string;
  limit?: number;
  offset?: number;
}) {
  const { area, transGroup, propertyType, dateFrom, dateTo, minValue, maxValue, rooms, limit = 50, offset = 0 } = opts;
  const conditions: string[] = [];
  if (area) conditions.push(`area_name_en = '${esc(area)}'`);
  if (transGroup) conditions.push(`trans_group_en = '${esc(transGroup)}'`);
  if (propertyType) conditions.push(`property_type_en = '${esc(propertyType)}'`);
  if (dateFrom) conditions.push(`instance_date >= '${esc(dateFrom)}'`);
  if (dateTo) conditions.push(`instance_date <= '${esc(dateTo)}'`);
  if (minValue) conditions.push(`actual_worth >= ${minValue}`);
  if (maxValue) conditions.push(`actual_worth <= ${maxValue}`);
  if (rooms) conditions.push(`rooms_en = '${esc(rooms)}'`);
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  
  const [data, countResult] = await Promise.all([
    queryDatabricks(`SELECT transaction_id, instance_date, area_name_en, trans_group_en, property_type_en, property_sub_type_en, rooms_en, procedure_area, actual_worth, meter_sale_price, building_name_en, project_name_en, master_project_en FROM ${table("transactions")} ${where} ORDER BY instance_date DESC LIMIT ${limit} OFFSET ${offset}`),
    queryDatabricks(`SELECT COUNT(*) as cnt FROM ${table("transactions")} ${where}`),
  ]);
  return { data, total: parseInt(countResult.rows[0]?.[0] || "0") };
}

export async function getTransactionFilterOptions() {
  const [areas, groups, types, roomsList] = await Promise.all([
    queryDatabricks(`SELECT DISTINCT area_name_en FROM ${table("transactions")} WHERE area_name_en IS NOT NULL ORDER BY area_name_en LIMIT 300`),
    queryDatabricks(`SELECT DISTINCT trans_group_en FROM ${table("transactions")} WHERE trans_group_en IS NOT NULL ORDER BY trans_group_en`),
    queryDatabricks(`SELECT DISTINCT property_type_en FROM ${table("transactions")} WHERE property_type_en IS NOT NULL ORDER BY property_type_en`),
    queryDatabricks(`SELECT DISTINCT rooms_en FROM ${table("transactions")} WHERE rooms_en IS NOT NULL ORDER BY rooms_en`),
  ]);
  return { areas, groups, types, roomsList };
}

// ─── Owners / Sellers / Buyers Tables ───────────────────────────────

/**
 * Parse a raw Databricks table name into a human-readable area name,
 * type (Owners/Sellers/Buyers), and data date if embedded in the name.
 */
export function parseTableName(raw: string): {
  areaName: string;
  type: "Owners" | "Sellers" | "Buyers";
  dataDate: string | null;
  rawName: string;
} {
  let type: "Owners" | "Sellers" | "Buyers" = "Owners";
  let cleaned = raw;

  // Detect type suffix
  if (cleaned.endsWith("_owners")) {
    type = "Owners";
    cleaned = cleaned.replace(/_owners$/, "");
  } else if (cleaned.endsWith("_sellers")) {
    type = "Sellers";
    cleaned = cleaned.replace(/_sellers$/, "");
  } else if (cleaned.endsWith("_buyers")) {
    type = "Buyers";
    cleaned = cleaned.replace(/_buyers$/, "");
  } else if (cleaned.endsWith("_owners_view") || cleaned.endsWith("_sellers_view") || cleaned.endsWith("_buyers_view")) {
    if (cleaned.includes("owners")) type = "Owners";
    else if (cleaned.includes("sellers")) type = "Sellers";
    else type = "Buyers";
    cleaned = cleaned.replace(/_(owners|sellers|buyers)_view$/, "");
  }

  // Extract data date patterns
  let dataDate: string | null = null;
  const monthNames: Record<string, string> = {
    jan: "January", january: "January", feb: "February", february: "February",
    mar: "March", march: "March", apr: "April", april: "April",
    may: "May", jun: "June", june: "June", jul: "July", july: "July",
    aug: "August", august: "August", sep: "September", september: "September",
    oct: "October", october: "October", nov: "November", november: "November",
    dec: "December", december: "December"
  };

  // Pattern: "f_april_2024_svr" or "f_april_2024_svr_1"
  const svrMatch = cleaned.match(/_f_(\w+)_(\d{4})_svr(?:_\d+)?/);
  if (svrMatch) {
    const m = monthNames[svrMatch[1].toLowerCase()];
    if (m) dataDate = `${m} ${svrMatch[2]}`;
    cleaned = cleaned.replace(/_f_\w+_\d{4}_svr(?:_\d+)?/, "");
  }

  // Pattern: "month_year" like "march_2024", "april_2024"
  if (!dataDate) {
    const monthYearMatch = cleaned.match(/_(january|february|march|april|may|june|july|august|september|october|november|december)_(\d{4})/i);
    if (monthYearMatch) {
      const m = monthNames[monthYearMatch[1].toLowerCase()];
      if (m) dataDate = `${m} ${monthYearMatch[2]}`;
      cleaned = cleaned.replace(/_(january|february|march|april|may|june|july|august|september|october|november|december)_(\d{4})/i, "");
    }
  }

  // Pattern: standalone year like "_2024" or "_2025" or "_2021" or "_2020"
  if (!dataDate) {
    const yearMatch = cleaned.match(/_(20\d{2})(?:xlsx)?(?:_|$)/);
    if (yearMatch) {
      dataDate = yearMatch[1];
      cleaned = cleaned.replace(/_(20\d{2})(?:xlsx)?/, "");
    }
  }

  // Pattern: standalone month abbreviation like "_oct" at end or before other segments
  if (!dataDate) {
    for (const [abbr, full] of Object.entries(monthNames)) {
      if (abbr.length <= 3) {
        const re = new RegExp(`_${abbr}(?:_|$)`, "i");
        if (re.test(cleaned)) {
          dataDate = full;
          cleaned = cleaned.replace(re, "_");
          break;
        }
      }
    }
  }

  // Clean up area name
  cleaned = cleaned
    .replace(/_+/g, " ")       // underscores to spaces
    .replace(/\s+/g, " ")      // collapse spaces
    .trim();

  // Remove trailing numbers that are version indicators (like "_1", "_2", "_v2")
  cleaned = cleaned.replace(/\s+v?\d+$/, "").trim();
  // Remove leading/trailing artifacts
  cleaned = cleaned.replace(/^\s+|\s+$/g, "");

  // Title case
  const areaName = cleaned
    .split(" ")
    .map(w => {
      if (w.length === 0) return w;
      // Keep known abbreviations uppercase
      const upper = w.toUpperCase();
      if (["MBR", "JGE", "DIFC", "MJL", "ALF", "JVC", "JVT", "DLD"].includes(upper)) return upper;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  return { areaName: areaName || raw, type, dataDate, rawName: raw };
}

export async function listOwnersTables() {
  const result = await queryDatabricks(`SHOW TABLES IN ${databricksNamespace}`);
  const allTables = result.rows.map((r: any) => r[1]);
  const ownersTables = allTables.filter((t: string) => t.includes("_owners") || t.includes("_sellers") || t.includes("_buyers"));
  const sorted = ownersTables.sort();
  return { columns: ["table_name"], rows: sorted.map((t: string) => [t]), rowCount: sorted.length };
}

/**
 * Enhanced table listing with parsed area names, types, dates, and column info.
 */
export async function listOwnersTablesEnhanced() {
  const result = await queryDatabricks(`SHOW TABLES IN ${databricksNamespace}`);
  const allTables = result.rows.map((r: any) => r[1]);
  const ownersTables = allTables
    .filter((t: string) => t.includes("_owners") || t.includes("_sellers") || t.includes("_buyers"))
    .sort();

  const parsed = ownersTables.map((t: string) => parseTableName(t));
  return parsed;
}

/**
 * Get schema (column names and types) for a specific table.
 */
export async function getTableSchema(tableName: string) {
  const safe = tableName.replace(/[^a-zA-Z0-9_]/g, "");
  const schema = await queryDatabricks(`DESCRIBE ${databricksNamespace}.${safe}`);
  const columns = schema.rows.map((r: any) => ({
    name: r[0] as string,
    type: r[1] as string,
  }));
  const hasTagsColumn = columns.some(c => c.name.toLowerCase().includes("tag"));
  return { columns, hasTagsColumn };
}

/**
 * Get owner taggings (distinct values from Tags column) for a table.
 */
export async function getOwnerTaggings(tableName: string) {
  const safe = tableName.replace(/[^a-zA-Z0-9_]/g, "");
  const schema = await queryDatabricks(`DESCRIBE ${databricksNamespace}.${safe}`);
  const colNames = schema.rows.map((r: any) => r[0] as string);
  const tagCol = colNames.find(c => c.toLowerCase() === "tags" || c.toLowerCase().includes("tag"));
  if (!tagCol) return { hasTagsColumn: false, taggings: [] };

  const result = await queryDatabricks(`SELECT ${tagCol}, COUNT(*) as cnt FROM ${databricksNamespace}.${safe} WHERE ${tagCol} IS NOT NULL AND ${tagCol} != '' GROUP BY ${tagCol} ORDER BY cnt DESC LIMIT 50`);
  return {
    hasTagsColumn: true,
    tagColumnName: tagCol,
    taggings: result.rows.map((r: any) => ({ tag: r[0], count: parseInt(r[1]) })),
  };
}

export async function queryOwnersTable(opts: {
  tableName: string;
  search?: string;
  limit?: number;
  offset?: number;
  propertyType?: string;
  nationality?: string;
}) {
  const { tableName, search, limit = 50, offset = 0, propertyType, nationality } = opts;
  const safe = tableName.replace(/[^a-zA-Z0-9_]/g, "");
  
  // Get schema first
  const schema = await queryDatabricks(`DESCRIBE ${databricksNamespace}.${safe}`);
  const colNames = schema.rows.map((r: any) => r[0]);
  
  // Build conditions
  const conditions: string[] = [];
  if (search) {
    const s = esc(search).toLowerCase();
    const searchCols = colNames.filter((c: string) => ["NameEn", "Mobile", "Project", "BuildingNameEn", "UnitNumber"].includes(c));
    if (searchCols.length > 0) {
      conditions.push(`(${searchCols.map((c: string) => `LOWER(CAST(${c} AS STRING)) LIKE '%${s}%'`).join(" OR ")})`);
    }
  }
  if (propertyType && colNames.includes("PropertyTypeEn")) {
    conditions.push(`PropertyTypeEn = '${esc(propertyType)}'`);
  }
  if (nationality && colNames.includes("CountryNameEn")) {
    conditions.push(`CountryNameEn = '${esc(nationality)}'`);
  }
  
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  
  const [data, countResult] = await Promise.all([
    queryDatabricks(`SELECT * FROM ${databricksNamespace}.${safe} ${where} ORDER BY 1 DESC LIMIT ${limit} OFFSET ${offset}`),
    queryDatabricks(`SELECT COUNT(*) as cnt FROM ${databricksNamespace}.${safe} ${where}`),
  ]);
  
  return { schema: colNames, data, total: parseInt(countResult.rows[0]?.[0] || "0") };
}

export async function getOwnersTableStats(tableName: string) {
  const safe = tableName.replace(/[^a-zA-Z0-9_]/g, "");
  const schema = await queryDatabricks(`DESCRIBE ${databricksNamespace}.${safe}`);
  const colNames = schema.rows.map((r: any) => r[0]);
  
  const queries: Promise<DatabricksResult>[] = [
    queryDatabricks(`SELECT COUNT(*) as cnt FROM ${databricksNamespace}.${safe}`),
  ];
  
  if (colNames.includes("PropertyTypeEn")) {
    queries.push(queryDatabricks(`SELECT PropertyTypeEn, COUNT(*) as cnt FROM ${databricksNamespace}.${safe} WHERE PropertyTypeEn IS NOT NULL GROUP BY PropertyTypeEn ORDER BY cnt DESC`));
  }
  if (colNames.includes("CountryNameEn")) {
    queries.push(queryDatabricks(`SELECT CountryNameEn, COUNT(*) as cnt FROM ${databricksNamespace}.${safe} WHERE CountryNameEn IS NOT NULL GROUP BY CountryNameEn ORDER BY cnt DESC LIMIT 15`));
  }
  if (colNames.includes("ProcedureValue")) {
    queries.push(queryDatabricks(`SELECT ROUND(SUM(ProcedureValue),0) as total, ROUND(AVG(ProcedureValue),0) as avg_val FROM ${databricksNamespace}.${safe} WHERE ProcedureValue IS NOT NULL`));
  }
  
  const results = await Promise.all(queries);
  return {
    totalCount: parseInt(results[0].rows[0]?.[0] || "0"),
    propertyTypes: colNames.includes("PropertyTypeEn") ? results[1] : null,
    nationalities: colNames.includes("CountryNameEn") ? results[2] : null,
    valueStats: colNames.includes("ProcedureValue") ? results[results.length - 1] : null,
  };
}

// ─── DLD Areas Lookup ───────────────────────────────────────────────

export async function getDLDAreas() {
  return queryDatabricks(`SELECT area_id, name_en, name_ar FROM ${table("lkp_areas")} ORDER BY name_en`);
}

// ─── Zone Mapping (hardcoded Dubai zone hierarchy) ──────────────────

// ─── DLD Areas with Projects (for DLD Areas & Projects page) ───────

export async function getDLDAreasWithProjects(opts?: { search?: string }) {
  const search = opts?.search;
  let searchCondition = "";
  if (search) {
    const s = search.replace(/'/g, "''").toLowerCase();
    searchCondition = ` AND (LOWER(area_name_en) LIKE '%${s}%' OR LOWER(COALESCE(project_name_en,'')) LIKE '%${s}%' OR LOWER(COALESCE(master_project_en,'')) LIKE '%${s}%')`;
  }

  const result = await queryDatabricks(`
    SELECT 
      area_name_en,
      project_name_en,
      master_project_en,
      COUNT(*) as txn_count,
      ROUND(SUM(actual_worth), 0) as total_value,
      ROUND(AVG(actual_worth), 0) as avg_value
    FROM ${table("transactions")}
    WHERE area_name_en IS NOT NULL${searchCondition}
    GROUP BY area_name_en, project_name_en, master_project_en
    ORDER BY area_name_en, txn_count DESC
  `);

  // Group by area, then by master project
  const areaMap = new Map<string, {
    areaName: string;
    totalTxns: number;
    totalValue: number;
    masterProjects: Map<string, {
      name: string;
      totalTxns: number;
      totalValue: number;
      projects: Array<{ name: string; txnCount: number; totalValue: number; avgValue: number }>;
    }>;
    standaloneProjects: Array<{ name: string; txnCount: number; totalValue: number; avgValue: number }>;
  }>();

  for (const row of result.rows) {
    const areaName = row[0] as string;
    const projectName = (row[1] as string || "").trim();
    const masterProject = (row[2] as string || "").trim();
    const txnCount = parseInt(row[3] || "0");
    const totalValue = parseFloat(row[4] || "0");
    const avgValue = parseFloat(row[5] || "0");

    if (!areaMap.has(areaName)) {
      areaMap.set(areaName, {
        areaName,
        totalTxns: 0,
        totalValue: 0,
        masterProjects: new Map(),
        standaloneProjects: [],
      });
    }

    const area = areaMap.get(areaName)!;
    area.totalTxns += txnCount;
    area.totalValue += totalValue;

    const projectEntry = { name: projectName || "(Unspecified)", txnCount, totalValue, avgValue };

    if (masterProject) {
      if (!area.masterProjects.has(masterProject)) {
        area.masterProjects.set(masterProject, {
          name: masterProject,
          totalTxns: 0,
          totalValue: 0,
          projects: [],
        });
      }
      const mp = area.masterProjects.get(masterProject)!;
      mp.totalTxns += txnCount;
      mp.totalValue += totalValue;
      if (projectName) {
        mp.projects.push(projectEntry);
      }
    } else if (projectName) {
      area.standaloneProjects.push(projectEntry);
    }
    // If both empty, it's just area-level transactions (land, etc.)
  }

  // Convert to array
  const areas = Array.from(areaMap.values()).map(a => ({
    areaName: a.areaName,
    totalTxns: a.totalTxns,
    totalValue: a.totalValue,
    masterProjects: Array.from(a.masterProjects.values()).map(mp => ({
      name: mp.name,
      totalTxns: mp.totalTxns,
      totalValue: mp.totalValue,
      projects: mp.projects.sort((x, y) => y.txnCount - x.txnCount),
    })).sort((x, y) => y.totalTxns - x.totalTxns),
    standaloneProjects: a.standaloneProjects.sort((x, y) => y.txnCount - x.txnCount),
    projectCount: a.standaloneProjects.length + Array.from(a.masterProjects.values()).reduce((sum, mp) => sum + mp.projects.length, 0),
    masterProjectCount: a.masterProjects.size,
  })).sort((a, b) => b.totalTxns - a.totalTxns);

  return {
    areas,
    totalAreas: areas.length,
    totalProjects: areas.reduce((s, a) => s + a.projectCount, 0),
    totalMasterProjects: areas.reduce((s, a) => s + a.masterProjectCount, 0),
  };
}

export const ZONE_HIERARCHY = {
  "CORE": {
    label: "Core & Al Furjan",
    color: "#00FF87",
    areas: ["Downtown Dubai", "Business Bay", "DIFC", "City Walk", "Al Wasl", "Jumeirah", "Al Safa", "Al Quoz"]
  },
  "WF": {
    label: "Waterfront",
    color: "#3B82F6",
    areas: ["Palm Jumeirah", "Dubai Marina", "JBR", "Bluewaters", "Dubai Harbour", "Emaar Beachfront", "La Mer", "Port de La Mer"]
  },
  "MBR": {
    label: "MBR City",
    color: "#A855F7",
    areas: ["District One", "Sobha Hartland", "Meydan", "Nad Al Sheba", "Dubai Hills Estate"]
  },
  "SUB": {
    label: "Suburbs",
    color: "#F59E0B",
    areas: ["Arabian Ranches", "Damac Hills", "Damac Lagoons", "Town Square", "JVC", "JVT", "Al Furjan", "Dubai Sports City", "Motor City", "Tilal Al Ghaf", "The Valley", "Villanova", "Mudon"]
  },
  "DSO": {
    label: "Dubai South & Outer",
    color: "#EC4899",
    areas: ["Dubai South", "Expo City", "Jebel Ali", "Dubai Islands", "Deira Islands"]
  },
};
