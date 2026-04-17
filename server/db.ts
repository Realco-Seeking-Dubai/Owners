import { eq, like, and, or, sql, desc, asc, inArray, count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  users,
  contacts,
  properties,
  communities,
  zoneAssignments,
  contactCommunities,
  tags,
  contactTags,
  contactNotes,
  type InsertContact,
  type InsertProperty,
  type InsertCommunity,
  type InsertZoneAssignment,
  type InsertContactCommunity,
  type InsertContactNote,
  type InsertTag,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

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

// ─── User helpers (unchanged) ───────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }
  try {
    const values: InsertUser = { openId: user.openId };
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
      values.role = "admin";
      updateSet.role = "admin";
    }
    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0)
      updateSet.lastSignedIn = new Date();
    await db
      .insert(users)
      .values(values)
      .onDuplicateKeyUpdate({ set: updateSet });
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
  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Contacts ───────────────────────────────────────────────────────────

export type ContactSearchParams = {
  query?: string;
  community?: string;
  zone?: string;
  country?: string;
  propertyType?: string;
  multiPropertyOnly?: boolean;
  sortField?: "name" | "totalProperties" | "community" | "mobile";
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
  zoneAssignments?: Record<string, string>;
};

export async function searchContacts(params: ContactSearchParams) {
  const db = await getDb();
  if (!db) return { contacts: [], total: 0 };

  const {
    query,
    community,
    zone,
    country,
    propertyType,
    multiPropertyOnly,
    sortField = "name",
    sortDir = "asc",
    page = 1,
    pageSize = 50,
    zoneAssignments: zoneMap = {},
  } = params;

  const conditions: any[] = [];

  // Text search across name, mobile, email
  if (query && query.trim()) {
    const q = `%${query.trim()}%`;
    conditions.push(
      or(
        like(contacts.name, q),
        like(contacts.mobile, q),
        like(contacts.email, q),
        like(contacts.secondaryMobile, q),
        like(contacts.allNames, q)
      )
    );
  }

  // Community filter
  if (community) {
    const contactIds = db
      .select({ contactId: contactCommunities.contactId })
      .from(contactCommunities)
      .where(eq(contactCommunities.communityName, community));
    conditions.push(inArray(contacts.id, contactIds));
  }

  // Zone filter — get communities in this zone
  if (zone && !community) {
    const zoneCommunities = Object.entries(zoneMap)
      .filter(([_, z]) => z === zone)
      .map(([c]) => c);
    if (zoneCommunities.length > 0) {
      const contactIds = db
        .select({ contactId: contactCommunities.contactId })
        .from(contactCommunities)
        .where(inArray(contactCommunities.communityName, zoneCommunities));
      conditions.push(inArray(contacts.id, contactIds));
    } else {
      // No communities in this zone, return empty
      return { contacts: [], total: 0 };
    }
  }

  // Country filter
  if (country) {
    conditions.push(eq(contacts.country, country));
  }

  // Multi-property only
  if (multiPropertyOnly) {
    conditions.push(sql`${contacts.totalProperties} > 1`);
  }

  // Property type filter — find contacts that have at least one property of this type
  if (propertyType) {
    const contactIds = db
      .select({ contactId: properties.contactId })
      .from(properties)
      .where(eq(properties.propertyType, propertyType))
      .groupBy(properties.contactId);
    conditions.push(inArray(contacts.id, contactIds));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Count
  const [countResult] = await db
    .select({ total: count() })
    .from(contacts)
    .where(whereClause);
  const total = countResult?.total ?? 0;

  // Sort
  let orderBy: any;
  const dir = sortDir === "desc" ? desc : asc;
  switch (sortField) {
    case "totalProperties":
      orderBy = dir(contacts.totalProperties);
      break;
    case "mobile":
      orderBy = dir(contacts.mobile);
      break;
    default:
      orderBy = dir(contacts.name);
  }

  // Fetch
  const offset = (page - 1) * pageSize;
  const rows = await db
    .select()
    .from(contacts)
    .where(whereClause)
    .orderBy(orderBy)
    .limit(pageSize)
    .offset(offset);

  return { contacts: rows, total };
}

export async function getContactById(id: number) {
  const db = await getDb();
  if (!db) return null;

  const [contact] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, id))
    .limit(1);
  if (!contact) return null;

  const props = await db
    .select()
    .from(properties)
    .where(eq(properties.contactId, id));
  const comms = await db
    .select()
    .from(contactCommunities)
    .where(eq(contactCommunities.contactId, id));

  return {
    ...contact,
    properties: props,
    communities: Array.from(new Set(comms.map(c => c.communityName))),
  };
}

// ─── Communities ─────────────────────────────────────────────────────────

export async function listCommunities() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(communities).orderBy(desc(communities.contactCount));
}

// ─── Zone Assignments ────────────────────────────────────────────────────

export async function listZoneAssignments() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(zoneAssignments);
}

export async function setZoneAssignment(communityName: string, zoneId: string) {
  const db = await getDb();
  if (!db) return;
  await db
    .insert(zoneAssignments)
    .values({ communityName, zoneId })
    .onDuplicateKeyUpdate({ set: { zoneId } });
}

export async function removeZoneAssignment(communityName: string) {
  const db = await getDb();
  if (!db) return;
  await db
    .delete(zoneAssignments)
    .where(eq(zoneAssignments.communityName, communityName));
}

export async function bulkSetZoneAssignments(
  assignments: { communityName: string; zoneId: string }[]
) {
  const db = await getDb();
  if (!db) return;
  if (assignments.length === 0) return;
  await db
    .insert(zoneAssignments)
    .values(assignments)
    .onDuplicateKeyUpdate({
      set: { zoneId: sql`values(${zoneAssignments.zoneId})` },
    });
}

// ─── Dashboard Stats ─────────────────────────────────────────────────────

export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return null;

  const [contactCount] = await db.select({ total: count() }).from(contacts);
  const [propertyCount] = await db.select({ total: count() }).from(properties);
  const communityList = await db
    .select()
    .from(communities)
    .orderBy(desc(communities.contactCount));

  const [multiOwnerCount] = await db
    .select({ total: count() })
    .from(contacts)
    .where(sql`${contacts.totalProperties} > 1`);

  const [withCountry] = await db
    .select({ total: count() })
    .from(contacts)
    .where(sql`${contacts.country} IS NOT NULL AND ${contacts.country} != ''`);

  const [withEmail] = await db
    .select({ total: count() })
    .from(contacts)
    .where(sql`${contacts.email} IS NOT NULL AND ${contacts.email} != ''`);

  // Top countries
  const topCountries = await db
    .select({
      country: contacts.country,
      total: count(),
    })
    .from(contacts)
    .where(sql`${contacts.country} IS NOT NULL AND ${contacts.country} != ''`)
    .groupBy(contacts.country)
    .orderBy(desc(count()))
    .limit(15);

  // Property type distribution
  const propertyTypes = await db
    .select({
      propertyType: properties.propertyType,
      total: count(),
    })
    .from(properties)
    .groupBy(properties.propertyType)
    .orderBy(desc(count()));

  // Ownership distribution (1 prop, 2 props, 3-5, 6-10, 10+)
  const ownershipDist = await db.execute(sql`
    SELECT
      CASE
        WHEN totalProperties = 1 THEN '1'
        WHEN totalProperties = 2 THEN '2'
        WHEN totalProperties BETWEEN 3 AND 5 THEN '3-5'
        WHEN totalProperties BETWEEN 6 AND 10 THEN '6-10'
        ELSE '10+'
      END AS bucket,
      COUNT(*) as total
    FROM contacts
    GROUP BY bucket
    ORDER BY MIN(totalProperties)
  `);

  // Top owners
  const topOwners = await db
    .select()
    .from(contacts)
    .orderBy(desc(contacts.totalProperties))
    .limit(15);

  // All unique countries for filter
  const allCountries = await db
    .select({ country: contacts.country })
    .from(contacts)
    .where(sql`${contacts.country} IS NOT NULL AND ${contacts.country} != ''`)
    .groupBy(contacts.country)
    .orderBy(asc(contacts.country));

  return {
    totalContacts: contactCount?.total ?? 0,
    totalProperties: propertyCount?.total ?? 0,
    totalCommunities: communityList.length,
    multiOwnerCount: multiOwnerCount?.total ?? 0,
    withCountry: withCountry?.total ?? 0,
    withEmail: withEmail?.total ?? 0,
    communities: communityList,
    topCountries,
    propertyTypes,
    ownershipDist: (ownershipDist as any)?.[0] ?? [],
    topOwners,
    allCountries: allCountries.map(c => c.country).filter(Boolean) as string[],
  };
}

// ─── Seed helpers ────────────────────────────────────────────────────────

export async function insertContactsBatch(batch: InsertContact[]) {
  const db = await getDb();
  if (!db) return [];
  if (batch.length === 0) return [];
  await db.insert(contacts).values(batch);
  // Return inserted IDs by querying back
  const mobiles = batch.map(b => b.mobile);
  const inserted = await db
    .select({ id: contacts.id, mobile: contacts.mobile })
    .from(contacts)
    .where(inArray(contacts.mobile, mobiles));
  return inserted;
}

export async function insertPropertiesBatch(batch: InsertProperty[]) {
  const db = await getDb();
  if (!db) return;
  if (batch.length === 0) return;
  // Insert in chunks of 500 to avoid query size limits
  for (let i = 0; i < batch.length; i += 500) {
    const chunk = batch.slice(i, i + 500);
    await db.insert(properties).values(chunk);
  }
}

export async function insertCommunitiesBatch(batch: InsertCommunity[]) {
  const db = await getDb();
  if (!db) return;
  if (batch.length === 0) return;
  for (const c of batch) {
    await db
      .insert(communities)
      .values(c)
      .onDuplicateKeyUpdate({
        set: { contactCount: c.contactCount, propertyCount: c.propertyCount },
      });
  }
}

export async function insertContactCommunitiesBatch(
  batch: InsertContactCommunity[]
) {
  const db = await getDb();
  if (!db) return;
  if (batch.length === 0) return;
  for (let i = 0; i < batch.length; i += 500) {
    const chunk = batch.slice(i, i + 500);
    await db.insert(contactCommunities).values(chunk);
  }
}

// ─── Contact Update ─────────────────────────────────────────────────────

export async function updateContact(
  id: number,
  data: Partial<{
    name: string;
    mobile: string;
    whatsapp: string | null;
    email: string | null;
    secondaryMobile: string | null;
    country: string | null;
    passportId: string | null;
    uaeId: string | null;
    birthDate: string | null;
  }>
) {
  const db = await getDb();
  if (!db) return null;
  await db.update(contacts).set(data).where(eq(contacts.id, id));
  const [updated] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, id))
    .limit(1);
  return updated ?? null;
}

function normalizePhone(value?: string | null): string {
  if (!value) return "";
  const digits = value.replace(/[^\d+]/g, "").replace(/^00/, "+");
  if (!digits) return "";
  return digits.startsWith("+") ? digits : `+${digits}`;
}

function normalizeName(value?: string | null): string {
  if (!value) return "";
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, m => m.toUpperCase());
}

function normalizeEmail(value?: string | null): string | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  return v || null;
}

export async function normalizeContact(id: number) {
  const db = await getDb();
  if (!db) return null;

  const [existing] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, id))
    .limit(1);
  if (!existing) return null;

  const normalizedName = normalizeName(existing.name) || existing.name;
  const normalizedMobile = normalizePhone(existing.mobile) || existing.mobile;
  const normalizedWhatsapp = normalizePhone(existing.whatsapp);
  const normalizedSecondary = normalizePhone(existing.secondaryMobile);
  const normalizedCountry = existing.country?.trim() || null;

  const historicalNames = (() => {
    const names = new Set<string>();
    names.add(existing.name);
    names.add(normalizedName);
    try {
      const parsed = JSON.parse(existing.allNames ?? "[]");
      if (Array.isArray(parsed)) {
        for (const n of parsed) {
          if (typeof n === "string" && n.trim()) names.add(normalizeName(n));
        }
      }
    } catch {
      // ignore malformed historical values
    }
    return JSON.stringify(Array.from(names).filter(Boolean));
  })();

  await db
    .update(contacts)
    .set({
      name: normalizedName,
      mobile: normalizedMobile,
      whatsapp: normalizedWhatsapp || null,
      secondaryMobile: normalizedSecondary || null,
      email: normalizeEmail(existing.email),
      country: normalizedCountry,
      allNames: historicalNames,
    })
    .where(eq(contacts.id, id));

  await db.insert(contactNotes).values({
    contactId: id,
    content: `[AI] Normalized contact fields (name/mobile/email/country) at ${new Date().toISOString()}`,
  });

  const [updated] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, id))
    .limit(1);
  return updated ?? null;
}

export async function findMergeSuggestions(limit = 25) {
  const db = await getDb();
  if (!db) return [];

  const all = await db
    .select({
      id: contacts.id,
      name: contacts.name,
      mobile: contacts.mobile,
      totalProperties: contacts.totalProperties,
    })
    .from(contacts)
    .orderBy(desc(contacts.totalProperties));

  const groups = new Map<
    string,
    { id: number; name: string; mobile: string; totalProperties: number }[]
  >();
  for (const c of all) {
    const key = normalizePhone(c.mobile);
    if (!key) continue;
    const current = groups.get(key) ?? [];
    current.push(c);
    groups.set(key, current);
  }

  const suggestions: Array<{
    normalizedMobile: string;
    primary: {
      id: number;
      name: string;
      mobile: string;
      totalProperties: number;
    };
    duplicates: Array<{
      id: number;
      name: string;
      mobile: string;
      totalProperties: number;
    }>;
  }> = [];

  for (const [normalizedMobile, group] of Array.from(groups.entries())) {
    if (group.length < 2) continue;
    const sorted = [...group].sort(
      (a, b) => b.totalProperties - a.totalProperties || a.id - b.id
    );
    suggestions.push({
      normalizedMobile,
      primary: sorted[0],
      duplicates: sorted.slice(1),
    });
  }

  return suggestions.slice(0, limit);
}

export async function mergeContacts(
  primaryContactId: number,
  duplicateContactId: number,
  reason?: string
) {
  const db = await getDb();
  if (!db) return { success: false as const, merged: false as const };
  if (primaryContactId === duplicateContactId) {
    return { success: false as const, merged: false as const };
  }

  const [primary] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, primaryContactId))
    .limit(1);
  const [duplicate] = await db
    .select()
    .from(contacts)
    .where(eq(contacts.id, duplicateContactId))
    .limit(1);
  if (!primary || !duplicate)
    return { success: false as const, merged: false as const };

  await db
    .update(properties)
    .set({ contactId: primaryContactId })
    .where(eq(properties.contactId, duplicateContactId));

  const duplicateCommunities = await db
    .select()
    .from(contactCommunities)
    .where(eq(contactCommunities.contactId, duplicateContactId));
  const primaryCommunities = await db
    .select()
    .from(contactCommunities)
    .where(eq(contactCommunities.contactId, primaryContactId));
  const existingCommunitySet = new Set(
    primaryCommunities.map(c => c.communityName)
  );
  for (const row of duplicateCommunities) {
    if (!existingCommunitySet.has(row.communityName)) {
      await db
        .insert(contactCommunities)
        .values({
          contactId: primaryContactId,
          communityName: row.communityName,
        });
    }
  }
  await db
    .delete(contactCommunities)
    .where(eq(contactCommunities.contactId, duplicateContactId));

  const duplicateTags = await db
    .select()
    .from(contactTags)
    .where(eq(contactTags.contactId, duplicateContactId));
  const primaryTags = await db
    .select()
    .from(contactTags)
    .where(eq(contactTags.contactId, primaryContactId));
  const existingTagSet = new Set(primaryTags.map(t => t.tagId));
  for (const row of duplicateTags) {
    if (!existingTagSet.has(row.tagId)) {
      await db
        .insert(contactTags)
        .values({ contactId: primaryContactId, tagId: row.tagId });
    }
  }
  await db
    .delete(contactTags)
    .where(eq(contactTags.contactId, duplicateContactId));

  await db
    .update(contactNotes)
    .set({ contactId: primaryContactId })
    .where(eq(contactNotes.contactId, duplicateContactId));

  const mergedNames = new Set<string>();
  [primary.name, duplicate.name].forEach(n =>
    mergedNames.add(normalizeName(n))
  );
  for (const raw of [primary.allNames, duplicate.allNames]) {
    try {
      const parsed = JSON.parse(raw ?? "[]");
      if (Array.isArray(parsed)) {
        for (const n of parsed) {
          if (typeof n === "string" && n.trim())
            mergedNames.add(normalizeName(n));
        }
      }
    } catch {
      // ignore malformed values
    }
  }

  const [propertyCount] = await db
    .select({ total: count() })
    .from(properties)
    .where(eq(properties.contactId, primaryContactId));

  await db
    .update(contacts)
    .set({
      allNames: JSON.stringify(Array.from(mergedNames).filter(Boolean)),
      totalProperties: propertyCount?.total ?? primary.totalProperties,
    })
    .where(eq(contacts.id, primaryContactId));

  await db.insert(contactNotes).values({
    contactId: primaryContactId,
    content: `[AI] Merged duplicate contact #${duplicateContactId} (${duplicate.name}). Reason: ${reason?.trim() || "Same normalized mobile"}`,
  });

  await db.delete(contacts).where(eq(contacts.id, duplicateContactId));

  return { success: true as const, merged: true as const };
}

// ─── Tags ───────────────────────────────────────────────────────────────

export async function listTags() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(tags).orderBy(asc(tags.name));
}

export async function createTag(name: string, color: string) {
  const db = await getDb();
  if (!db) return null;
  await db.insert(tags).values({ name, color });
  const [created] = await db
    .select()
    .from(tags)
    .where(eq(tags.name, name))
    .limit(1);
  return created ?? null;
}

export async function deleteTag(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(contactTags).where(eq(contactTags.tagId, id));
  await db.delete(tags).where(eq(tags.id, id));
}

export async function getContactTags(contactId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      tagId: contactTags.tagId,
      tagName: tags.name,
      tagColor: tags.color,
    })
    .from(contactTags)
    .innerJoin(tags, eq(contactTags.tagId, tags.id))
    .where(eq(contactTags.contactId, contactId));
  return rows;
}

export async function addTagToContact(contactId: number, tagId: number) {
  const db = await getDb();
  if (!db) return;
  // Avoid duplicates
  const existing = await db
    .select()
    .from(contactTags)
    .where(
      and(eq(contactTags.contactId, contactId), eq(contactTags.tagId, tagId))
    )
    .limit(1);
  if (existing.length === 0) {
    await db.insert(contactTags).values({ contactId, tagId });
  }
}

export async function removeTagFromContact(contactId: number, tagId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .delete(contactTags)
    .where(
      and(eq(contactTags.contactId, contactId), eq(contactTags.tagId, tagId))
    );
}

// ─── Notes ──────────────────────────────────────────────────────────────

export async function getContactNotes(contactId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(contactNotes)
    .where(eq(contactNotes.contactId, contactId))
    .orderBy(desc(contactNotes.createdAt));
}

export async function addContactNote(contactId: number, content: string) {
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .insert(contactNotes)
    .values({ contactId, content })
    .$returningId();
  const insertedId = result[0]?.id;
  if (!insertedId) return null;
  const [note] = await db
    .select()
    .from(contactNotes)
    .where(eq(contactNotes.id, insertedId))
    .limit(1);
  return note ?? null;
}

export async function updateContactNote(noteId: number, content: string) {
  const db = await getDb();
  if (!db) return null;
  await db
    .update(contactNotes)
    .set({ content })
    .where(eq(contactNotes.id, noteId));
  const [updated] = await db
    .select()
    .from(contactNotes)
    .where(eq(contactNotes.id, noteId))
    .limit(1);
  return updated ?? null;
}

export async function deleteContactNote(noteId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(contactNotes).where(eq(contactNotes.id, noteId));
}

export async function clearAllData() {
  const db = await getDb();
  if (!db) return;
  await db.delete(contactCommunities);
  await db.delete(properties);
  await db.delete(contacts);
  await db.delete(communities);
}

// ─── Community Management ──────────────────────────────────────────────

export async function getCommunityDetails() {
  const db = await getDb();
  if (!db) return [];

  // Get communities with buyer/seller counts
  const communityList = await db
    .select()
    .from(communities)
    .orderBy(asc(communities.name));

  // Get buyer/seller counts per community
  const buyerSeller = await db.execute(sql`
    SELECT community,
      SUM(CASE WHEN partyType = 'Buyer' THEN 1 ELSE 0 END) AS buyers,
      SUM(CASE WHEN partyType = 'Seller' THEN 1 ELSE 0 END) AS sellers
    FROM properties
    WHERE partyType IS NOT NULL AND partyType != ''
    GROUP BY community
  `);
  const bsMap: Record<string, { buyers: number; sellers: number }> = {};
  const bsRows = (buyerSeller as any)?.[0] ?? [];
  for (const row of bsRows) {
    bsMap[row.community] = {
      buyers: Number(row.buyers) || 0,
      sellers: Number(row.sellers) || 0,
    };
  }

  // Get zone assignments
  const zones = await db.select().from(zoneAssignments);
  const zoneMap: Record<string, string> = {};
  for (const z of zones) {
    zoneMap[z.communityName] = z.zoneId;
  }

  return communityList.map(c => ({
    ...c,
    buyers: bsMap[c.name]?.buyers ?? 0,
    sellers: bsMap[c.name]?.sellers ?? 0,
    zoneId: zoneMap[c.name] ?? null,
  }));
}

export async function renameCommunity(oldName: string, newName: string) {
  const db = await getDb();
  if (!db) return;

  // Update community name
  await db
    .update(communities)
    .set({ name: newName })
    .where(eq(communities.name, oldName));

  // Update zone assignment
  await db.execute(
    sql`UPDATE zone_assignments SET communityName = ${newName} WHERE communityName = ${oldName}`
  );

  // Update contact_communities
  await db.execute(
    sql`UPDATE contact_communities SET communityName = ${newName} WHERE communityName = ${oldName}`
  );

  // Update properties
  await db
    .update(properties)
    .set({ community: newName })
    .where(eq(properties.community, oldName));
}

export async function mergeCommunities(
  sourceNames: string[],
  targetName: string
) {
  const db = await getDb();
  if (!db) return;

  // For each source community, move all data to target
  for (const source of sourceNames) {
    if (source === targetName) continue;

    // Move properties
    await db
      .update(properties)
      .set({ community: targetName })
      .where(eq(properties.community, source));

    // Move contact_communities — avoid duplicates
    // First, get contacts in source
    const sourceContacts = await db
      .select({ contactId: contactCommunities.contactId })
      .from(contactCommunities)
      .where(eq(contactCommunities.communityName, source));

    // Get contacts already in target
    const targetContacts = await db
      .select({ contactId: contactCommunities.contactId })
      .from(contactCommunities)
      .where(eq(contactCommunities.communityName, targetName));
    const targetSet = new Set(targetContacts.map(c => c.contactId));

    // Insert new connections
    const newConnections = sourceContacts.filter(
      c => !targetSet.has(c.contactId)
    );
    if (newConnections.length > 0) {
      for (let i = 0; i < newConnections.length; i += 500) {
        const chunk = newConnections.slice(i, i + 500);
        await db
          .insert(contactCommunities)
          .values(
            chunk.map(c => ({
              contactId: c.contactId,
              communityName: targetName,
            }))
          );
      }
    }

    // Delete source community connections
    await db
      .delete(contactCommunities)
      .where(eq(contactCommunities.communityName, source));

    // Delete source zone assignment
    await db
      .delete(zoneAssignments)
      .where(eq(zoneAssignments.communityName, source));

    // Delete source community
    await db.delete(communities).where(eq(communities.name, source));
  }

  // Recalculate target community counts
  const [contactCount] = await db
    .select({ total: count() })
    .from(contactCommunities)
    .where(eq(contactCommunities.communityName, targetName));

  const [propertyCount] = await db
    .select({ total: count() })
    .from(properties)
    .where(eq(properties.community, targetName));

  await db
    .update(communities)
    .set({
      contactCount: contactCount?.total ?? 0,
      propertyCount: propertyCount?.total ?? 0,
    })
    .where(eq(communities.name, targetName));
}

// Get buyer/seller stats for a specific community
export async function getCommunityBuyerSellerStats(communityName: string) {
  const db = await getDb();
  if (!db) return { buyers: 0, sellers: 0, total: 0 };

  const result = await db.execute(sql`
    SELECT
      SUM(CASE WHEN partyType = 'Buyer' THEN 1 ELSE 0 END) AS buyers,
      SUM(CASE WHEN partyType = 'Seller' THEN 1 ELSE 0 END) AS sellers,
      COUNT(*) AS total
    FROM properties
    WHERE community = ${communityName}
  `);

  const row = (result as any)?.[0]?.[0];
  return {
    buyers: Number(row?.buyers) || 0,
    sellers: Number(row?.sellers) || 0,
    total: Number(row?.total) || 0,
  };
}
