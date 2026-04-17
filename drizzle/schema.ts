import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  decimal,
  index,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Communities / Master Projects
 */
export const communities = mysqlTable("communities", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull().unique(),
  contactCount: int("contactCount").default(0).notNull(),
  propertyCount: int("propertyCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Community = typeof communities.$inferSelect;
export type InsertCommunity = typeof communities.$inferInsert;

/**
 * Zone assignments — maps a community to a zone
 */
export const zoneAssignments = mysqlTable("zone_assignments", {
  id: int("id").autoincrement().primaryKey(),
  communityName: varchar("communityName", { length: 255 }).notNull().unique(),
  zoneId: varchar("zoneId", { length: 50 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ZoneAssignment = typeof zoneAssignments.$inferSelect;
export type InsertZoneAssignment = typeof zoneAssignments.$inferInsert;

/**
 * Contacts — property owners (merged by mobile number)
 */
export const contacts = mysqlTable(
  "contacts",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 500 }).notNull(),
    allNames: text("allNames"), // JSON array of all name variants
    mobile: varchar("mobile", { length: 50 }).notNull(),
    whatsapp: varchar("whatsapp", { length: 50 }),
    email: varchar("email", { length: 320 }),
    secondaryMobile: varchar("secondaryMobile", { length: 50 }),
    country: varchar("country", { length: 255 }),
    passportId: varchar("passportId", { length: 100 }),
    uaeId: varchar("uaeId", { length: 100 }),
    birthDate: varchar("birthDate", { length: 50 }),
    totalProperties: int("totalProperties").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_contacts_mobile").on(table.mobile),
    index("idx_contacts_name").on(table.name),
    index("idx_contacts_country").on(table.country),
    index("idx_contacts_totalProperties").on(table.totalProperties),
  ]
);

export type Contact = typeof contacts.$inferSelect;
export type InsertContact = typeof contacts.$inferInsert;

/**
 * Properties — individual property records linked to contacts
 */
export const properties = mysqlTable(
  "properties",
  {
    id: int("id").autoincrement().primaryKey(),
    contactId: int("contactId").notNull(),
    community: varchar("community", { length: 255 }).notNull(),
    subCommunity: varchar("subCommunity", { length: 255 }),
    unitNumber: varchar("unitNumber", { length: 100 }),
    villaNumber: varchar("villaNumber", { length: 100 }),
    buildingName: varchar("buildingName", { length: 255 }),
    propertyType: varchar("propertyType", { length: 100 }),
    beds: varchar("beds", { length: 50 }),
    sizeSqm: decimal("sizeSqm", { precision: 12, scale: 2 }),
    sizeSqft: decimal("sizeSqft", { precision: 12, scale: 2 }),
    plotSizeSqm: decimal("plotSizeSqm", { precision: 12, scale: 2 }),
    transactionDate: varchar("transactionDate", { length: 50 }),
    transactionValue: decimal("transactionValue", { precision: 15, scale: 2 }),
    transactionType: varchar("transactionType", { length: 100 }),
    partyType: varchar("partyType", { length: 50 }),
    completionStatus: varchar("completionStatus", { length: 100 }),
    sourceFile: varchar("sourceFile", { length: 255 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("idx_properties_contactId").on(table.contactId),
    index("idx_properties_community").on(table.community),
    index("idx_properties_propertyType").on(table.propertyType),
  ]
);

export type Property = typeof properties.$inferSelect;
export type InsertProperty = typeof properties.$inferInsert;

/**
 * Contact-Community junction (for fast lookups)
 */
export const contactCommunities = mysqlTable(
  "contact_communities",
  {
    id: int("id").autoincrement().primaryKey(),
    contactId: int("contactId").notNull(),
    communityName: varchar("communityName", { length: 255 }).notNull(),
  },
  table => [
    index("idx_cc_contactId").on(table.contactId),
    index("idx_cc_communityName").on(table.communityName),
  ]
);

export type ContactCommunity = typeof contactCommunities.$inferSelect;
export type InsertContactCommunity = typeof contactCommunities.$inferInsert;

/**
 * Tags — reusable labels for categorizing contacts
 */
export const tags = mysqlTable("tags", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  color: varchar("color", { length: 20 }).notNull().default("#6366f1"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Tag = typeof tags.$inferSelect;
export type InsertTag = typeof tags.$inferInsert;

/**
 * Contact-Tag junction — links contacts to tags
 */
export const contactTags = mysqlTable(
  "contact_tags",
  {
    id: int("id").autoincrement().primaryKey(),
    contactId: int("contactId").notNull(),
    tagId: int("tagId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("idx_ct_contactId").on(table.contactId),
    index("idx_ct_tagId").on(table.tagId),
  ]
);

export type ContactTag = typeof contactTags.$inferSelect;
export type InsertContactTag = typeof contactTags.$inferInsert;

/**
 * Contact Notes — private notes attached to contacts
 */
export const contactNotes = mysqlTable(
  "contact_notes",
  {
    id: int("id").autoincrement().primaryKey(),
    contactId: int("contactId").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("idx_cn_contactId").on(table.contactId)]
);

export type ContactNote = typeof contactNotes.$inferSelect;
export type InsertContactNote = typeof contactNotes.$inferInsert;
