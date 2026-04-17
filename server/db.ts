import { eq, and, like, or, desc, sql, count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  users,
  contacts,
  boardItems,
  syncLogs,
  databricksCache,
  zones,
  zoneAreas,
  zoneMasterProjects,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ─── Contact queries ─────────────────────────────────────────────────
export async function getContacts(opts: {
  limit?: number;
  offset?: number;
  search?: string;
  sourceBoard?: string;
  buyerStatus?: string;
  hasDuplicates?: boolean;
  showMerged?: boolean;
}) {
  const db = await getDb();
  if (!db) return { contacts: [], total: 0 };

  const { limit = 50, offset = 0, search, sourceBoard, buyerStatus, hasDuplicates, showMerged } = opts;
  const conditions: any[] = [];
  if (!showMerged) conditions.push(eq(contacts.isMerged, false));
  if (search) {
    conditions.push(
      or(
        like(contacts.fullName, `%${search}%`),
        like(contacts.phoneLast9, `%${search}%`),
        like(contacts.emailNormalized, `%${search}%`),
        like(contacts.area, `%${search}%`)
      )!
    );
  }
  if (sourceBoard) conditions.push(eq(contacts.sourceBoard, sourceBoard));
  if (buyerStatus) conditions.push(eq(contacts.buyerStatus, buyerStatus));
  if (hasDuplicates) conditions.push(sql`${contacts.duplicateGroupId} IS NOT NULL`);

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalResult] = await Promise.all([
    db.select().from(contacts).where(where).orderBy(desc(contacts.updatedAt)).limit(limit).offset(offset),
    db.select({ count: count() }).from(contacts).where(where),
  ]);

  return { contacts: rows, total: totalResult[0]?.count || 0 };
}

export async function getContactById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(contacts).where(eq(contacts.id, id)).limit(1);
  return result[0] || null;
}

export async function getDuplicateGroups(limit: number = 20) {
  const db = await getDb();
  if (!db) return [];
  const groups = await db.execute(sql`
    SELECT duplicateGroupId, COUNT(*) as cnt, GROUP_CONCAT(fullName SEPARATOR ' | ') as names
    FROM contacts WHERE duplicateGroupId IS NOT NULL AND isMerged = false
    GROUP BY duplicateGroupId ORDER BY cnt DESC LIMIT ${limit}
  `);
  return (groups as any)[0] || [];
}

export async function mergeContacts(primaryId: number, mergeIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const primary = await getContactById(primaryId);
  if (!primary) throw new Error("Primary contact not found");
  for (const id of mergeIds) {
    if (id === primaryId) continue;
    await db.update(contacts).set({ isMerged: true, mergedIntoId: primaryId }).where(eq(contacts.id, id));
  }
  return primary;
}

// ─── Dashboard stats ─────────────────────────────────────────────────
export async function getLocalStats() {
  const db = await getDb();
  if (!db) return null;
  const [totalContacts, totalBoardItems, sourceBreakdown, statusBreakdown, duplicateCount] = await Promise.all([
    db.select({ count: count() }).from(contacts).where(eq(contacts.isMerged, false)),
    db.select({ count: count() }).from(boardItems),
    db.execute(sql`SELECT sourceBoard, COUNT(*) as cnt FROM contacts WHERE isMerged = false GROUP BY sourceBoard ORDER BY cnt DESC`),
    db.execute(sql`SELECT buyerStatus, COUNT(*) as cnt FROM contacts WHERE buyerStatus IS NOT NULL AND isMerged = false GROUP BY buyerStatus ORDER BY cnt DESC`),
    db.execute(sql`SELECT COUNT(DISTINCT duplicateGroupId) as cnt FROM contacts WHERE duplicateGroupId IS NOT NULL AND isMerged = false`),
  ]);
  return {
    totalContacts: totalContacts[0]?.count || 0,
    totalBoardItems: totalBoardItems[0]?.count || 0,
    sourceBreakdown: (sourceBreakdown as any)[0] || [],
    statusBreakdown: (statusBreakdown as any)[0] || [],
    duplicateGroups: ((duplicateCount as any)[0]?.[0] as any)?.cnt || 0,
  };
}

// ─── Sync logs ───────────────────────────────────────────────────────
export async function getSyncLogs(limit: number = 20) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(syncLogs).orderBy(desc(syncLogs.startedAt)).limit(limit);
}

// ─── Zone Management ─────────────────────────────────────────────────────

const DEFAULT_ZONES = [
  { code: "CORE", label: "Core & Al Furjan", color: "#00FF87", sortOrder: 1, areas: ["Downtown Dubai", "Business Bay", "DIFC", "City Walk", "Al Wasl", "Jumeirah", "Al Safa", "Al Quoz"] },
  { code: "WF", label: "Waterfront", color: "#3B82F6", sortOrder: 2, areas: ["Palm Jumeirah", "Dubai Marina", "JBR", "Bluewaters", "Dubai Harbour", "Emaar Beachfront", "La Mer", "Port de La Mer"] },
  { code: "MBR", label: "MBR City", color: "#A855F7", sortOrder: 3, areas: ["District One", "Sobha Hartland", "Meydan", "Nad Al Sheba", "Dubai Hills Estate"] },
  { code: "SUB", label: "Suburbs", color: "#F59E0B", sortOrder: 4, areas: ["Arabian Ranches", "Damac Hills", "Damac Lagoons", "Town Square", "JVC", "JVT", "Al Furjan", "Dubai Sports City", "Motor City", "Tilal Al Ghaf", "The Valley", "Villanova", "Mudon"] },
  { code: "DSO", label: "Dubai South & Outer", color: "#EC4899", sortOrder: 5, areas: ["Dubai South", "Expo City", "Jebel Ali", "Dubai Islands", "Deira Islands"] },
];

export async function seedZonesIfEmpty() {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select({ count: count() }).from(zones);
  if ((existing[0]?.count || 0) > 0) return;
  // Seed default zones
  for (const z of DEFAULT_ZONES) {
    const [result] = await db.insert(zones).values({ code: z.code, label: z.label, color: z.color, sortOrder: z.sortOrder }).$returningId();
    const zoneId = result.id;
    for (const area of z.areas) {
      await db.insert(zoneAreas).values({ zoneId, areaName: area });
    }
  }
}

export async function getZonesWithItems() {
  const db = await getDb();
  if (!db) return [];
  await seedZonesIfEmpty();
  const allZones = await db.select().from(zones).orderBy(zones.sortOrder);
  const allAreas = await db.select().from(zoneAreas);
  const allProjects = await db.select().from(zoneMasterProjects);
  return allZones.map(z => ({
    ...z,
    areas: allAreas.filter(a => a.zoneId === z.id).map(a => ({ id: a.id, name: a.areaName })),
    masterProjects: allProjects.filter(p => p.zoneId === z.id).map(p => ({ id: p.id, name: p.projectName, area: p.areaName })),
  }));
}

export async function createZone(data: { code: string; label: string; color: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const maxOrder = await db.select({ max: sql<number>`COALESCE(MAX(sortOrder), 0)` }).from(zones);
  const [result] = await db.insert(zones).values({ ...data, sortOrder: (maxOrder[0]?.max || 0) + 1 }).$returningId();
  return result.id;
}

export async function updateZone(id: number, data: { label?: string; color?: string; code?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const updateSet: Record<string, any> = {};
  if (data.label !== undefined) updateSet.label = data.label;
  if (data.color !== undefined) updateSet.color = data.color;
  if (data.code !== undefined) updateSet.code = data.code;
  if (Object.keys(updateSet).length > 0) {
    await db.update(zones).set(updateSet).where(eq(zones.id, id));
  }
}

export async function deleteZone(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(zoneAreas).where(eq(zoneAreas.zoneId, id));
  await db.delete(zoneMasterProjects).where(eq(zoneMasterProjects.zoneId, id));
  await db.delete(zones).where(eq(zones.id, id));
}

export async function addAreaToZone(zoneId: number, areaName: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(zoneAreas).values({ zoneId, areaName }).$returningId();
  return result.id;
}

export async function removeAreaFromZone(areaId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(zoneAreas).where(eq(zoneAreas.id, areaId));
}

export async function moveAreaToZone(areaId: number, newZoneId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(zoneAreas).set({ zoneId: newZoneId }).where(eq(zoneAreas.id, areaId));
}

export async function addMasterProjectToZone(zoneId: number, projectName: string, areaName?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(zoneMasterProjects).values({ zoneId, projectName, areaName: areaName || null }).$returningId();
  return result.id;
}

export async function removeMasterProjectFromZone(projectId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(zoneMasterProjects).where(eq(zoneMasterProjects.id, projectId));
}

export async function moveMasterProjectToZone(projectId: number, newZoneId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(zoneMasterProjects).set({ zoneId: newZoneId }).where(eq(zoneMasterProjects.id, projectId));
}

// ─── Data quality ────────────────────────────────────────────────────────
export async function getDataQualityReport() {
  const db = await getDb();
  if (!db) return null;
  const [total, missingPhone, missingEmail, missingName, missingArea, duplicates, boardCounts] = await Promise.all([
    db.select({ count: count() }).from(contacts).where(eq(contacts.isMerged, false)),
    db.execute(sql`SELECT COUNT(*) as cnt FROM contacts WHERE phoneLast9 IS NULL AND isMerged = false`),
    db.execute(sql`SELECT COUNT(*) as cnt FROM contacts WHERE emailNormalized IS NULL AND isMerged = false`),
    db.execute(sql`SELECT COUNT(*) as cnt FROM contacts WHERE fullName IS NULL AND isMerged = false`),
    db.execute(sql`SELECT COUNT(*) as cnt FROM contacts WHERE area IS NULL AND isMerged = false`),
    db.execute(sql`SELECT COUNT(DISTINCT duplicateGroupId) as cnt FROM contacts WHERE duplicateGroupId IS NOT NULL AND isMerged = false`),
    db.execute(sql`SELECT boardName, COUNT(*) as cnt FROM board_items GROUP BY boardName ORDER BY cnt DESC`),
  ]);
  const totalCount = total[0]?.count || 0;
  const mp = ((missingPhone as any)[0]?.[0] as any)?.cnt || 0;
  const me = ((missingEmail as any)[0]?.[0] as any)?.cnt || 0;
  const mn = ((missingName as any)[0]?.[0] as any)?.cnt || 0;
  const ma = ((missingArea as any)[0]?.[0] as any)?.cnt || 0;
  return {
    totalContacts: totalCount,
    missingPhone: mp, missingEmail: me, missingName: mn, missingArea: ma,
    duplicateGroups: ((duplicates as any)[0]?.[0] as any)?.cnt || 0,
    boardItemCounts: (boardCounts as any)[0] || [],
    completeness: totalCount > 0
      ? {
          phone: Math.round(((totalCount - mp) / totalCount) * 100),
          email: Math.round(((totalCount - me) / totalCount) * 100),
          name: Math.round(((totalCount - mn) / totalCount) * 100),
          area: Math.round(((totalCount - ma) / totalCount) * 100),
        }
      : { phone: 0, email: 0, name: 0, area: 0 },
  };
}
