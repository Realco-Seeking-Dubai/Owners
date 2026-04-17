import { eq, and, sql } from "drizzle-orm";
import { getDb } from "./db";
import { contacts, boardItems, syncLogs, type InsertContact, type InsertBoardItem } from "../drizzle/schema";

// Board configuration mapping
const BOARD_CONFIG: Record<number, { name: string; type: string }> = {
  10079757998: { name: "SEEKING_DUBAI", type: "buyers" },
  8379687608: { name: "NETWORK_MANAGER", type: "network" },
  9619766928: { name: "LEAD_TANK", type: "leads" },
  18397638562: { name: "MASTER_CONTACTS_1", type: "contacts" },
  18397965276: { name: "MASTER_CONTACTS_SHARD30", type: "contacts" },
  18397638735: { name: "MASTER_CONTACTS_2", type: "contacts" },
  18397642325: { name: "MASTER_CONTACTS_3", type: "contacts" },
  18395501885: { name: "PROPERTY_INQUIRY", type: "inquiry" },
  18389250836: { name: "HOOZH_KHALED", type: "contacts" },
  18397638653: { name: "MASTER_TIMELINE", type: "timeline" },
};

// ─── Phone normalization ─────────────────────────────────────────────
export function normalizePhone(raw: string | null | undefined): { normalized: string; last9: string } | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length < 7) return null;
  const last9 = digits.slice(-9);
  return { normalized: digits, last9 };
}

// ─── Email normalization ─────────────────────────────────────────────
export function normalizeEmail(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed.includes("@")) return null;
  return trimmed;
}

// ─── Board-specific column mapping ──────────────────────────────────
// Each board has different column IDs. We map them to our unified schema.

interface ExtractedFields {
  phone: string | null;
  email: string | null;
  status: string | null;
  area: string | null;
  person: string | null;
  notes: string | null;
  databricksId: string | null;
  confidenceScore: number | null;
  extra: Record<string, any>;
}

function extractFromSeekingDubai(cv: Record<string, any>): ExtractedFields {
  return {
    phone: cv.phone_mkpcgahx || null,
    email: cv.email_mkpchngj || null,
    status: cv.status || null,
    area: Array.isArray(cv.board_relation_mkpczm71)
      ? cv.board_relation_mkpczm71.map((v: any) => v.name).filter(Boolean).join(", ")
      : null,
    person: typeof cv.person === "string" ? cv.person : null,
    notes: cv.long_text_mkvxdzwn || null,
    databricksId: null,
    confidenceScore: null,
    extra: pickExtra(cv, ["text_mkpctrfx", "dropdown_mkpc8wre", "dropdown_mkpcq8my", "dropdown_mkw1q5vw"]),
  };
}

function extractFromMasterContactsShard(cv: Record<string, any>): ExtractedFields {
  // SHARD30 uses text_ columns for structured data
  // text_mm03dhzf = full name (normalized), text_mm03dnnp = phone, text_mm03wk91 = phone with +
  // text_mm03me0p = last 9 digits, text_mm03f9de = area, text_mm03m699 = master contact ID
  // numeric_mm03pgzv = confidence score
  return {
    phone: cv.text_mm03wk91 || cv.text_mm03dnnp || null,
    email: null, // SHARD30 doesn't have email columns
    status: null,
    area: cv.text_mm03f9de || null,
    person: null,
    notes: cv.long_text_mm03mjfz || null,
    databricksId: cv.text_mm03m699 || null,
    confidenceScore: cv.numeric_mm03pgzv ? parseInt(cv.numeric_mm03pgzv) : null,
    extra: pickExtra(cv, ["text_mm036t5r", "text_mm0391ch", "text_mm033012", "text_mm0335b7", "text_mm03y50d"]),
  };
}

function extractFromNetworkManager(cv: Record<string, any>): ExtractedFields {
  // NETWORK_MANAGER uses standard column names: status, person, dropdown4 (nationality)
  return {
    phone: null, // no phone column in network manager
    email: null,
    status: typeof cv.status === "string" ? cv.status : null,
    area: null,
    person: typeof cv.person === "string" ? cv.person : null,
    notes: null,
    databricksId: null,
    confidenceScore: null,
    extra: pickExtra(cv, ["dropdown4", "dropdown_mkmssjmz", "dropdown_mksng8er", "date"]),
  };
}

function extractFromHoozhKhaled(cv: Record<string, any>): ExtractedFields {
  // HOOZH_KHALED uses: phone, email, status, dropdown (source), quick_summary
  return {
    phone: typeof cv.phone === "string" ? cv.phone : null,
    email: typeof cv.email === "string" ? cv.email : null,
    status: typeof cv.status === "string" ? cv.status : null,
    area: null,
    person: null,
    notes: cv.quick_summary_mkmyekpe || null,
    databricksId: null,
    confidenceScore: null,
    extra: pickExtra(cv, ["dropdown", "label_mkn32s6a", "status11", "whatsapp"]),
  };
}

function extractFromLeadTank(cv: Record<string, any>): ExtractedFields {
  // LEAD_TANK uses same structure as SEEKING_DUBAI
  return extractFromSeekingDubai(cv);
}

function extractGeneric(cv: Record<string, any>): ExtractedFields {
  // Generic extraction for boards with unknown structure
  let phone: string | null = null;
  let email: string | null = null;
  let status: string | null = null;
  let area: string | null = null;
  let person: string | null = null;
  let notes: string | null = null;
  const extra: Record<string, any> = {};

  for (const [colId, value] of Object.entries(cv)) {
    if (value === null || value === undefined) continue;
    const v = value as any;

    if ((colId.startsWith("phone_") || colId === "phone") && typeof v === "string") {
      if (!phone) phone = v;
    } else if ((colId.startsWith("email_") || colId === "email") && typeof v === "string") {
      if (!email) email = v;
    } else if ((colId === "status" || colId.startsWith("color_")) && typeof v === "string" && v !== "None") {
      if (!status) status = v;
    } else if (colId.startsWith("board_relation_") && Array.isArray(v) && v.length > 0) {
      area = v.map((x: any) => x.name).filter(Boolean).join(", ");
    } else if ((colId === "person" || colId.startsWith("people_")) && typeof v === "string") {
      person = v;
    } else if ((colId.startsWith("long_text_") || colId === "notes") && typeof v === "string") {
      notes = v;
    } else if (colId.startsWith("text_") && typeof v === "string") {
      extra[colId] = v;
    }
  }

  return { phone, email, status, area, person, notes, databricksId: null, confidenceScore: null, extra };
}

function pickExtra(cv: Record<string, any>, keys: string[]): Record<string, any> {
  const result: Record<string, any> = {};
  for (const k of keys) {
    if (cv[k] !== null && cv[k] !== undefined) {
      result[k] = cv[k];
    }
  }
  return Object.keys(result).length > 0 ? result : {};
}

// ─── Extract contact fields from Monday column values ────────────────
function extractContactFromItem(
  item: any,
  boardId: number,
  boardName: string
): InsertContact {
  const cv = item.column_values || {};

  // Route to board-specific extractor
  let fields: ExtractedFields;
  switch (boardId) {
    case 10079757998: // SEEKING_DUBAI
      fields = extractFromSeekingDubai(cv);
      break;
    case 18397965276: // MASTER_CONTACTS_SHARD30
    case 18397638562: // MASTER_CONTACTS_1
    case 18397638735: // MASTER_CONTACTS_2
    case 18397642325: // MASTER_CONTACTS_3
      fields = extractFromMasterContactsShard(cv);
      break;
    case 8379687608: // NETWORK_MANAGER
      fields = extractFromNetworkManager(cv);
      break;
    case 18389250836: // HOOZH_KHALED
      fields = extractFromHoozhKhaled(cv);
      break;
    case 9619766928: // LEAD_TANK
      fields = extractFromLeadTank(cv);
      break;
    default:
      fields = extractGeneric(cv);
  }

  // For SHARD30, use the normalized name from text_mm03dhzf if available
  let fullName = item.name || null;
  if (boardId === 18397965276 && cv.text_mm03dhzf) {
    // Use the cleaned name from the column, but keep original if it's better
    const cleanedName = cv.text_mm03dhzf;
    if (cleanedName && cleanedName !== "Task 1" && cleanedName !== "Item 1") {
      fullName = cleanedName.split(" ").map((w: string) =>
        w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
      ).join(" ");
    }
  }

  const phoneData = normalizePhone(fields.phone);
  const emailNorm = normalizeEmail(fields.email);

  return {
    fullName,
    phoneRaw: fields.phone,
    phoneNormalized: phoneData?.normalized || null,
    phoneLast9: phoneData?.last9 || null,
    emailRaw: fields.email,
    emailNormalized: emailNorm,
    buyerStatus: fields.status,
    sourceBoard: boardName,
    sourceBoardId: boardId,
    mondayItemId: parseInt(item.id) || null,
    area: fields.area,
    assignedAgent: fields.person,
    notes: fields.notes,
    databricksId: fields.databricksId,
    confidenceScore: fields.confidenceScore,
    extraColumns: Object.keys(fields.extra).length > 0 ? fields.extra : null,
    firstSeenAt: item.created_at ? new Date(item.created_at) : null,
    lastSeenAt: item.updated_at ? new Date(item.updated_at) : null,
  };
}

// ─── Import board data from fetched JSON ─────────────────────────────
export async function importBoardData(boardData: {
  board_id: number;
  board_name: string;
  items: any[];
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const boardId = boardData.board_id;
  const boardName = boardData.board_name;
  const items = boardData.items;

  // Create sync log
  const [logResult] = await db.insert(syncLogs).values({
    boardId,
    boardName,
    syncType: "monday",
    status: "running",
    startedAt: new Date(),
  });
  const logId = logResult.insertId;

  let created = 0;
  let updated = 0;
  let skipped = 0;

  try {
    // Process in batches of 100
    for (let i = 0; i < items.length; i += 100) {
      const batch = items.slice(i, i + 100);

      for (const item of batch) {
        const mondayItemId = parseInt(item.id);
        if (!mondayItemId) {
          skipped++;
          continue;
        }

        // Skip placeholder items
        if (item.name === "Task 1" || item.name === "Item 1") {
          // Still store as board item but skip contact creation
          const boardItemData: InsertBoardItem = {
            mondayItemId,
            boardId,
            boardName,
            itemName: item.name || null,
            columnValues: item.column_values || null,
            mondayCreatedAt: item.created_at || null,
            mondayUpdatedAt: item.updated_at || null,
          };

          const existing = await db
            .select({ id: boardItems.id })
            .from(boardItems)
            .where(and(eq(boardItems.mondayItemId, mondayItemId), eq(boardItems.boardId, boardId)))
            .limit(1);

          if (existing.length > 0) {
            await db.update(boardItems).set(boardItemData).where(eq(boardItems.id, existing[0].id));
          } else {
            await db.insert(boardItems).values(boardItemData);
          }
          skipped++;
          continue;
        }

        // Upsert board item
        const existing = await db
          .select({ id: boardItems.id })
          .from(boardItems)
          .where(and(eq(boardItems.mondayItemId, mondayItemId), eq(boardItems.boardId, boardId)))
          .limit(1);

        const boardItemData: InsertBoardItem = {
          mondayItemId,
          boardId,
          boardName,
          itemName: item.name || null,
          columnValues: item.column_values || null,
          mondayCreatedAt: item.created_at || null,
          mondayUpdatedAt: item.updated_at || null,
        };

        if (existing.length > 0) {
          await db.update(boardItems).set(boardItemData).where(eq(boardItems.id, existing[0].id));
        } else {
          await db.insert(boardItems).values(boardItemData);
        }

        // Extract and upsert contact
        const contactData = extractContactFromItem(item, boardId, boardName);
        if (contactData.fullName) {
          const existingContact = await db
            .select({ id: contacts.id })
            .from(contacts)
            .where(and(eq(contacts.mondayItemId, mondayItemId), eq(contacts.sourceBoardId, boardId)))
            .limit(1);

          if (existingContact.length > 0) {
            await db.update(contacts).set(contactData).where(eq(contacts.id, existingContact[0].id));
            updated++;
          } else {
            await db.insert(contacts).values(contactData);
            created++;
          }
        } else {
          skipped++;
        }
      }
    }

    // Update sync log
    await db
      .update(syncLogs)
      .set({
        status: "completed",
        itemsProcessed: items.length,
        itemsCreated: created,
        itemsUpdated: updated,
        itemsSkipped: skipped,
        completedAt: new Date(),
      })
      .where(eq(syncLogs.id, logId));

    return { created, updated, skipped, total: items.length };
  } catch (error: any) {
    await db
      .update(syncLogs)
      .set({
        status: "failed",
        errorMessage: error.message,
        itemsProcessed: created + updated + skipped,
        itemsCreated: created,
        itemsUpdated: updated,
        itemsSkipped: skipped,
        completedAt: new Date(),
      })
      .where(eq(syncLogs.id, logId));
    throw error;
  }
}

// ─── Run normalization / dedup pass ──────────────────────────────────
export async function runNormalization() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const [logResult] = await db.insert(syncLogs).values({
    syncType: "normalize",
    status: "running",
    startedAt: new Date(),
  });
  const logId = logResult.insertId;

  try {
    // Reset existing duplicate groups
    await db.execute(sql`UPDATE contacts SET duplicateGroupId = NULL WHERE isMerged = false`);

    // Find duplicates by phone last 9 digits
    const phoneDups = await db.execute(sql`
      SELECT phoneLast9, GROUP_CONCAT(id) as ids, COUNT(*) as cnt
      FROM contacts
      WHERE phoneLast9 IS NOT NULL AND isMerged = false
      GROUP BY phoneLast9
      HAVING cnt > 1
      LIMIT 5000
    `);

    let dupGroups = 0;
    const rows = (phoneDups as any)[0] || [];
    for (const row of rows) {
      dupGroups++;
      const ids = String(row.ids).split(",").map(Number);
      for (const id of ids) {
        await db.update(contacts).set({ duplicateGroupId: dupGroups }).where(eq(contacts.id, id));
      }
    }

    // Find duplicates by email (only for contacts not already in a dup group)
    const emailDups = await db.execute(sql`
      SELECT emailNormalized, GROUP_CONCAT(id) as ids, COUNT(*) as cnt
      FROM contacts
      WHERE emailNormalized IS NOT NULL AND isMerged = false AND duplicateGroupId IS NULL
      GROUP BY emailNormalized
      HAVING cnt > 1
      LIMIT 5000
    `);

    const emailRows = (emailDups as any)[0] || [];
    for (const row of emailRows) {
      dupGroups++;
      const ids = String(row.ids).split(",").map(Number);
      for (const id of ids) {
        await db.update(contacts).set({ duplicateGroupId: dupGroups }).where(eq(contacts.id, id));
      }
    }

    await db
      .update(syncLogs)
      .set({
        status: "completed",
        itemsProcessed: dupGroups,
        completedAt: new Date(),
      })
      .where(eq(syncLogs.id, logId));

    return { duplicateGroups: dupGroups, phoneDuplicates: rows.length, emailDuplicates: emailRows.length };
  } catch (error: any) {
    await db
      .update(syncLogs)
      .set({ status: "failed", errorMessage: error.message, completedAt: new Date() })
      .where(eq(syncLogs.id, logId));
    throw error;
  }
}

export { BOARD_CONFIG };
