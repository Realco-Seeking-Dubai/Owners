import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  bigint,
  json,
  boolean,
  index,
} from "drizzle-orm/mysql-core";

// ─── Users ───────────────────────────────────────────────────────────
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

// ─── Unified Contacts ───────────────────────────────────────────────
export const contacts = mysqlTable(
  "contacts",
  {
    id: int("id").autoincrement().primaryKey(),
    fullName: varchar("fullName", { length: 512 }),
    phoneRaw: varchar("phoneRaw", { length: 64 }),
    phoneNormalized: varchar("phoneNormalized", { length: 20 }),
    phoneLast9: varchar("phoneLast9", { length: 9 }),
    emailRaw: varchar("emailRaw", { length: 320 }),
    emailNormalized: varchar("emailNormalized", { length: 320 }),
    buyerStatus: varchar("buyerStatus", { length: 64 }),
    sellerStatus: varchar("sellerStatus", { length: 64 }),
    tags: text("tags"),
    roles: varchar("roles", { length: 256 }),
    sourceBoard: varchar("sourceBoard", { length: 128 }),
    sourceBoardId: bigint("sourceBoardId", { mode: "number" }),
    mondayItemId: bigint("mondayItemId", { mode: "number" }),
    area: varchar("area", { length: 256 }),
    assignedAgent: varchar("assignedAgent", { length: 256 }),
    notes: text("notes"),
    extraColumns: json("extraColumns"),
    databricksId: varchar("databricksId", { length: 128 }),
    confidenceScore: int("confidenceScore"),
    duplicateGroupId: int("duplicateGroupId"),
    mergedIntoId: int("mergedIntoId"),
    isMerged: boolean("isMerged").default(false),
    firstSeenAt: timestamp("firstSeenAt"),
    lastSeenAt: timestamp("lastSeenAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("idx_phone").on(table.phoneLast9),
    index("idx_email").on(table.emailNormalized),
    index("idx_name").on(table.fullName),
    index("idx_source").on(table.sourceBoard),
    index("idx_buyer_status").on(table.buyerStatus),
    index("idx_merged").on(table.isMerged),
  ]
);

export type Contact = typeof contacts.$inferSelect;
export type InsertContact = typeof contacts.$inferInsert;

// ─── Monday Board Items (raw) ───────────────────────────────────────
export const boardItems = mysqlTable(
  "board_items",
  {
    id: int("id").autoincrement().primaryKey(),
    mondayItemId: bigint("mondayItemId", { mode: "number" }).notNull(),
    boardId: bigint("boardId", { mode: "number" }).notNull(),
    boardName: varchar("boardName", { length: 128 }).notNull(),
    itemName: varchar("itemName", { length: 512 }),
    columnValues: json("columnValues"),
    mondayCreatedAt: varchar("mondayCreatedAt", { length: 64 }),
    mondayUpdatedAt: varchar("mondayUpdatedAt", { length: 64 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("idx_monday_item").on(table.mondayItemId),
    index("idx_board").on(table.boardId),
  ]
);

export type BoardItem = typeof boardItems.$inferSelect;
export type InsertBoardItem = typeof boardItems.$inferInsert;

// ─── Sync Logs ──────────────────────────────────────────────────────
export const syncLogs = mysqlTable("sync_logs", {
  id: int("id").autoincrement().primaryKey(),
  boardId: bigint("boardId", { mode: "number" }),
  boardName: varchar("boardName", { length: 128 }),
  syncType: varchar("syncType", { length: 32 }).notNull(),
  status: varchar("status", { length: 32 }).notNull(),
  itemsProcessed: int("itemsProcessed").default(0),
  itemsCreated: int("itemsCreated").default(0),
  itemsUpdated: int("itemsUpdated").default(0),
  itemsSkipped: int("itemsSkipped").default(0),
  errorMessage: text("errorMessage"),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export type SyncLog = typeof syncLogs.$inferSelect;
export type InsertSyncLog = typeof syncLogs.$inferInsert;

// ─── Databricks Cache ───────────────────────────────────────────────
export const databricksCache = mysqlTable(
  "databricks_cache",
  {
    id: int("id").autoincrement().primaryKey(),
    queryKey: varchar("queryKey", { length: 256 }).notNull(),
    resultData: json("resultData"),
    rowCount: int("rowCount").default(0),
    cachedAt: timestamp("cachedAt").defaultNow().notNull(),
    expiresAt: timestamp("expiresAt"),
  },
  (table) => [index("idx_query_key").on(table.queryKey)]
);

export type DatabricksCache = typeof databricksCache.$inferSelect;

// ─── Deals (from Rooks board) ──────────────────────────────────────
export const deals = mysqlTable(
  "deals",
  {
    id: int("id").autoincrement().primaryKey(),
    mondayItemId: bigint("mondayItemId", { mode: "number" }).notNull(),
    dealName: varchar("dealName", { length: 512 }),
    propertyCode: varchar("propertyCode", { length: 256 }),
    sellingPrice: bigint("sellingPrice", { mode: "number" }),
    totalCommission: bigint("totalCommission", { mode: "number" }),
    dealStatus: varchar("dealStatus", { length: 128 }),
    dealType: varchar("dealType", { length: 128 }),
    transactionMonth: varchar("transactionMonth", { length: 32 }),
    transactionYear: varchar("transactionYear", { length: 8 }),
    dateTransacted: varchar("dateTransacted", { length: 32 }),
    notes: text("notes"),
    rawColumnValues: json("rawColumnValues"),
    mondayCreatedAt: varchar("mondayCreatedAt", { length: 64 }),
    mondayUpdatedAt: varchar("mondayUpdatedAt", { length: 64 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("idx_deal_monday").on(table.mondayItemId),
    index("idx_deal_property").on(table.propertyCode),
    index("idx_deal_status").on(table.dealStatus),
    index("idx_deal_year").on(table.transactionYear),
  ]
);

export type Deal = typeof deals.$inferSelect;
export type InsertDeal = typeof deals.$inferInsert;

// ─── Deal Participants (clients + collaborators from sub-items) ────
export const dealParticipants = mysqlTable(
  "deal_participants",
  {
    id: int("id").autoincrement().primaryKey(),
    dealId: int("dealId").notNull(),
    mondaySubItemId: bigint("mondaySubItemId", { mode: "number" }),
    participantName: varchar("participantName", { length: 256 }),
    fullPersonName: varchar("fullPersonName", { length: 256 }),
    role: varchar("role", { length: 128 }),
    participantType: mysqlEnum("participantType", [
      "client", "agent", "company", "external_payee", "collaborator", "kickback"
    ]).default("agent").notNull(),
    commissionAmount: bigint("commissionAmount", { mode: "number" }),
    paymentStatus: varchar("paymentStatus", { length: 64 }),
    matchedContactId: int("matchedContactId"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("idx_participant_deal").on(table.dealId),
    index("idx_participant_name").on(table.participantName),
    index("idx_participant_type").on(table.participantType),
  ]
);

export type DealParticipant = typeof dealParticipants.$inferSelect;
export type InsertDealParticipant = typeof dealParticipants.$inferInsert;

// ─── Agents (Monday.com users with aggregated stats) ───────────────
export const agents = mysqlTable(
  "agents",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 256 }).notNull(),
    mondayUserId: varchar("mondayUserId", { length: 64 }),
    agentRole: mysqlEnum("agentRole", [
      "agent", "listing_admin", "admin",
      "collaborator", "external_payee", "client"
    ]).default("agent"),
    agentCategory: mysqlEnum("agentCategory", ["internal", "external"]).default("internal"),
    totalDeals: int("totalDeals").default(0),
    totalSalesVolume: bigint("totalSalesVolume", { mode: "number" }).default(0),
    totalEarnings: bigint("totalEarnings", { mode: "number" }).default(0),
    avgDealSize: bigint("avgDealSize", { mode: "number" }).default(0),
    isCompany: boolean("isCompany").default(false),
    isActive: boolean("isActive").default(true),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("idx_agent_name").on(table.name),
    index("idx_agent_role").on(table.agentRole),
    index("idx_agent_category").on(table.agentCategory),
  ]
);

export type Agent = typeof agents.$inferSelect;
export type InsertAgent = typeof agents.$inferInsert;

// ─── Agent Merges (audit trail) ─────────────────────────────────────
export const agentMerges = mysqlTable("agent_merges", {
  id: int("id").autoincrement().primaryKey(),
  primaryAgentId: int("primaryAgentId").notNull(),
  primaryAgentName: varchar("primaryAgentName", { length: 256 }).notNull(),
  mergedAgentId: int("mergedAgentId").notNull(),
  mergedAgentName: varchar("mergedAgentName", { length: 256 }).notNull(),
  dealsMoved: int("dealsMoved").default(0),
  mergedAt: timestamp("mergedAt").defaultNow().notNull(),
});

export type AgentMerge = typeof agentMerges.$inferSelect;
export type InsertAgentMerge = typeof agentMerges.$inferInsert;

// ─── Zones (editable zone configuration) ──────────────────────────
export const zones = mysqlTable("zones", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  label: varchar("label", { length: 256 }).notNull(),
  color: varchar("color", { length: 32 }).default("#6B7280").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Zone = typeof zones.$inferSelect;
export type InsertZone = typeof zones.$inferInsert;

// ─── Zone Areas (areas assigned to zones) ─────────────────────────
export const zoneAreas = mysqlTable(
  "zone_areas",
  {
    id: int("id").autoincrement().primaryKey(),
    zoneId: int("zoneId").notNull(),
    areaName: varchar("areaName", { length: 256 }).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("idx_zone_area_zone").on(table.zoneId),
    index("idx_zone_area_name").on(table.areaName),
  ]
);

export type ZoneArea = typeof zoneAreas.$inferSelect;
export type InsertZoneArea = typeof zoneAreas.$inferInsert;

// ─── Zone Master Projects (master projects assigned to zones) ─────
export const zoneMasterProjects = mysqlTable(
  "zone_master_projects",
  {
    id: int("id").autoincrement().primaryKey(),
    zoneId: int("zoneId").notNull(),
    projectName: varchar("projectName", { length: 256 }).notNull(),
    areaName: varchar("areaName", { length: 256 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("idx_zone_mp_zone").on(table.zoneId),
    index("idx_zone_mp_name").on(table.projectName),
  ]
);

export type ZoneMasterProject = typeof zoneMasterProjects.$inferSelect;
export type InsertZoneMasterProject = typeof zoneMasterProjects.$inferInsert;