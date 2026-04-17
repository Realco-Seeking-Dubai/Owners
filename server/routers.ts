import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import * as databricks from "./databricks";
import { importBoardData, runNormalization, BOARD_CONFIG } from "./mondaySync";
import { chatWithBot } from "./aiBot";
import * as dealsParser from "./dealsParser";
import * as fs from "fs";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── Dashboard (live aggregated) ──────────────────────────────────
  dashboard: router({
    stats: publicProcedure.query(async () => {
      const localStats = await db.getLocalStats();
      let databricksStats: any = null;
      try {
        databricksStats = await databricks.getDashboardStats();
      } catch (e: any) {
        console.warn("Databricks stats failed:", e.message);
      }
      return { local: localStats, databricks: databricksStats };
    }),
    transactionStats: publicProcedure.query(async () => {
      try {
        return await databricks.getTransactionStats();
      } catch (e: any) {
        console.warn("Transaction stats failed:", e.message);
        return null;
      }
    }),
  }),

  // ─── Contacts (local + Databricks) ────────────────────────────────
  contacts: router({
    list: publicProcedure
      .input(z.object({
        limit: z.number().min(1).max(200).default(50),
        offset: z.number().min(0).default(0),
        search: z.string().optional(),
        sourceBoard: z.string().optional(),
        buyerStatus: z.string().optional(),
        hasDuplicates: z.boolean().optional(),
        showMerged: z.boolean().optional(),
      }))
      .query(({ input }) => db.getContacts(input)),

    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => db.getContactById(input.id)),

    duplicates: publicProcedure
      .input(z.object({ limit: z.number().default(20) }))
      .query(({ input }) => db.getDuplicateGroups(input.limit)),

    merge: protectedProcedure
      .input(z.object({ primaryId: z.number(), mergeIds: z.array(z.number()) }))
      .mutation(({ input }) => db.mergeContacts(input.primaryId, input.mergeIds)),

    // Databricks enriched contacts
    databricksList: publicProcedure
      .input(z.object({
        limit: z.number().default(50),
        offset: z.number().default(0),
        search: z.string().optional(),
        sourceBoard: z.string().optional(),
        role: z.string().optional(),
        hasPhone: z.boolean().optional(),
        hasEmail: z.boolean().optional(),
        sortBy: z.string().optional(),
        sortDir: z.string().optional(),
      }))
      .query(({ input }) => databricks.getContactsFromDatabricks(input)),

    databricksDetail: publicProcedure
      .input(z.object({ contactId: z.string() }))
      .query(({ input }) => databricks.getContactDetail(input.contactId)),

    sourceBoards: publicProcedure.query(() => databricks.getSourceBoards()),
  }),

  // ─── Timeline ─────────────────────────────────────────────────────
  timeline: router({
    activity: publicProcedure
      .input(z.object({
        board: z.string().optional(),
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        limit: z.number().default(100),
      }))
      .query(({ input }) => databricks.getTimelineActivity(input)),

    byMonth: publicProcedure.query(() => databricks.getTimelineByMonth()),
    byBoard: publicProcedure.query(() => databricks.getTimelineByBoard()),
  }),

  // ─── DLD Transactions ─────────────────────────────────────────────
  transactions: router({
    list: publicProcedure
      .input(z.object({
        area: z.string().optional(),
        transGroup: z.string().optional(),
        propertyType: z.string().optional(),
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
        minValue: z.number().optional(),
        maxValue: z.number().optional(),
        rooms: z.string().optional(),
        limit: z.number().default(50),
        offset: z.number().default(0),
      }))
      .query(({ input }) => databricks.getTransactions(input)),

    filterOptions: publicProcedure.query(() => databricks.getTransactionFilterOptions()),
    stats: publicProcedure.query(() => databricks.getTransactionStats()),

    // DLD Areas with Projects
    dldAreasWithProjects: publicProcedure
      .input(z.object({ search: z.string().optional() }))
      .query(({ input }) => databricks.getDLDAreasWithProjects(input)),
  }),

   // ─── Owners / Sellers / Buyers ──────────────────────────────────
  owners: router({
    tables: publicProcedure.query(() => databricks.listOwnersTables()),
    tablesEnhanced: publicProcedure.query(() => databricks.listOwnersTablesEnhanced()),

    tableSchema: publicProcedure
      .input(z.object({ tableName: z.string() }))
      .query(({ input }) => databricks.getTableSchema(input.tableName)),

    tableTaggings: publicProcedure
      .input(z.object({ tableName: z.string() }))
      .query(({ input }) => databricks.getOwnerTaggings(input.tableName)),

    tableData: publicProcedure
      .input(z.object({
        tableName: z.string(),
        search: z.string().optional(),
        limit: z.number().default(50),
        offset: z.number().default(0),
        propertyType: z.string().optional(),
        nationality: z.string().optional(),
      }))
      .query(({ input }) => databricks.queryOwnersTable(input)),

    tableStats: publicProcedure
      .input(z.object({ tableName: z.string() }))
      .query(({ input }) => databricks.getOwnersTableStats(input.tableName)),
  }),

    // ─── Zones & Areas ────────────────────────────────────────
  zones: router({
    // Read
    list: publicProcedure.query(() => db.getZonesWithItems()),
    hierarchy: publicProcedure.query(() => databricks.ZONE_HIERARCHY),
    dldAreas: publicProcedure.query(() => databricks.getDLDAreas()),

    // Zone CRUD
    create: protectedProcedure
      .input(z.object({ code: z.string().min(1), label: z.string().min(1), color: z.string().default("#6B7280") }))
      .mutation(({ input }) => db.createZone(input)),
    update: protectedProcedure
      .input(z.object({ id: z.number(), label: z.string().optional(), color: z.string().optional(), code: z.string().optional() }))
      .mutation(({ input }) => db.updateZone(input.id, input)),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => db.deleteZone(input.id)),

    // Area management
    addArea: protectedProcedure
      .input(z.object({ zoneId: z.number(), areaName: z.string().min(1) }))
      .mutation(({ input }) => db.addAreaToZone(input.zoneId, input.areaName)),
    removeArea: protectedProcedure
      .input(z.object({ areaId: z.number() }))
      .mutation(({ input }) => db.removeAreaFromZone(input.areaId)),
    moveArea: protectedProcedure
      .input(z.object({ areaId: z.number(), newZoneId: z.number() }))
      .mutation(({ input }) => db.moveAreaToZone(input.areaId, input.newZoneId)),

    // Master Project management
    addMasterProject: protectedProcedure
      .input(z.object({ zoneId: z.number(), projectName: z.string().min(1), areaName: z.string().optional() }))
      .mutation(({ input }) => db.addMasterProjectToZone(input.zoneId, input.projectName, input.areaName)),
    removeMasterProject: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .mutation(({ input }) => db.removeMasterProjectFromZone(input.projectId)),
    moveMasterProject: protectedProcedure
      .input(z.object({ projectId: z.number(), newZoneId: z.number() }))
      .mutation(({ input }) => db.moveMasterProjectToZone(input.projectId, input.newZoneId)),
  }),

  // ─── Monday Sync ──────────────────────────────────────────────────
  sync: router({
    logs: publicProcedure.query(() => db.getSyncLogs(30)),
    boards: publicProcedure.query(() => {
      return Object.entries(BOARD_CONFIG).map(([id, config]) => ({
        boardId: Number(id),
        ...config,
      }));
    }),
    importBoard: protectedProcedure
      .input(z.object({ boardId: z.number(), boardName: z.string() }))
      .mutation(async ({ input }) => {
        const filePath = `/home/ubuntu/board_data/${input.boardName}.json`;
        if (!fs.existsSync(filePath)) {
          throw new Error(`Board data file not found: ${filePath}. Run Monday.com fetch first.`);
        }
        const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
        return importBoardData(data);
      }),
    importAll: protectedProcedure.mutation(async () => {
      const results: any[] = [];
      for (const [boardId, config] of Object.entries(BOARD_CONFIG)) {
        const filePath = `/home/ubuntu/board_data/${config.name}.json`;
        if (!fs.existsSync(filePath)) {
          results.push({ board: config.name, error: "File not found" });
          continue;
        }
        try {
          const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
          const result = await importBoardData(data);
          results.push({ board: config.name, ...result });
        } catch (e: any) {
          results.push({ board: config.name, error: e.message });
        }
      }
      return results;
    }),
    normalize: protectedProcedure.mutation(() => runNormalization()),
  }),

  // ─── Databricks Raw Query ─────────────────────────────────────────
  databricks: router({
    query: protectedProcedure
      .input(z.object({ sql: z.string() }))
      .mutation(({ input }) => databricks.queryDatabricks(input.sql)),
  }),

  // ─── AI Bot ───────────────────────────────────────────────────────
  aiBot: router({
    chat: publicProcedure
      .input(z.object({
        message: z.string(),
        history: z.array(z.object({ role: z.string(), content: z.string() })).default([]),
      }))
      .mutation(({ input }) => chatWithBot(input.message, input.history)),
  }),

  // ─── Deals & Clients ──────────────────────────────────────────────
  deals: router({
    stats: publicProcedure.query(() => dealsParser.getDealsStats()),
    filteredStats: publicProcedure
      .input(z.object({ year: z.string().optional(), month: z.string().optional() }))
      .query(({ input }) => dealsParser.getFilteredDealsStats(input)),
    byYearMonth: publicProcedure.query(() => dealsParser.getDealsByYearMonth()),
    availableYearsMonths: publicProcedure.query(() => dealsParser.getAvailableYearsMonths()),
    yearWise: publicProcedure.query(() => dealsParser.getYearWiseBreakdown()),
    areaWise: publicProcedure
      .input(z.object({ year: z.string().optional(), month: z.string().optional() }))
      .query(({ input }) => dealsParser.getAreaWiseBreakdown(input)),
    sourceWise: publicProcedure
      .input(z.object({ year: z.string().optional(), month: z.string().optional() }))
      .query(({ input }) => dealsParser.getSourceWiseBreakdown(input)),
    statusWise: publicProcedure
      .input(z.object({ year: z.string().optional(), month: z.string().optional() }))
      .query(({ input }) => dealsParser.getStatusWiseBreakdown(input)),
    list: publicProcedure
      .input(z.object({
        status: z.string().optional(),
        year: z.string().optional(),
        month: z.string().optional(),
        search: z.string().optional(),
        limit: z.number().default(50),
        offset: z.number().default(0),
      }))
      .query(({ input }) => dealsParser.getDealsList(input)),
    clients: publicProcedure
      .input(z.object({
        search: z.string().optional(),
        limit: z.number().default(50),
        offset: z.number().default(0),
      }))
      .query(({ input }) => dealsParser.getClientsList(input)),
    importRooks: protectedProcedure.mutation(async () => {
      const filePath = "/home/ubuntu/board_data/ROOKS_ACCOUNTS.json";
      if (!fs.existsSync(filePath)) {
        throw new Error("Rooks board data not found. Run the fetch first.");
      }
      return dealsParser.importRooksDeals(filePath);
    }),
  }),

  //  // ─── Agents / Users ───────────────────────────────────────────
  agents: router({
    list: publicProcedure
      .input(z.object({
        search: z.string().optional(),
        includeCompany: z.boolean().default(false),
      }))
      .query(({ input }) => dealsParser.getAgentsList(input)),
    listWithPayments: publicProcedure
      .input(z.object({
        search: z.string().optional(),
        includeCompany: z.boolean().default(false),
      }))
      .query(({ input }) => dealsParser.getAgentsWithPaymentBreakdown(input)),
    deals: publicProcedure
      .input(z.object({ agentName: z.string() }))
      .query(({ input }) => dealsParser.getAgentDeals(input.agentName)),
    monthlyBreakdown: publicProcedure
      .input(z.object({ agentName: z.string() }))
      .query(({ input }) => dealsParser.getAgentMonthlyBreakdown(input.agentName)),
    
    // Agent deduplication
    duplicates: publicProcedure.query(() => dealsParser.detectDuplicateAgents()),
    merge: protectedProcedure
      .input(z.object({ primaryAgentId: z.number(), mergeAgentIds: z.array(z.number()) }))
      .mutation(({ input }) => dealsParser.mergeAgents(input.primaryAgentId, input.mergeAgentIds)),
    mergeHistory: publicProcedure.query(() => dealsParser.getMergeHistory()),

    // Agent role management
    updateRole: protectedProcedure
      .input(z.object({
        agentId: z.number(),
        agentRole: z.enum(["agent", "listing_admin", "admin", "collaborator", "external_payee", "client"]),
      }))
      .mutation(async ({ input }) => {
        const internalRoles = ["agent", "listing_admin", "admin"];
        const category = internalRoles.includes(input.agentRole) ? "internal" : "external";
        return dealsParser.updateAgentRole(input.agentId, input.agentRole, category);
      }),

    // Update participant type in a deal
    updateParticipantType: protectedProcedure
      .input(z.object({
        participantId: z.number(),
        participantType: z.enum(["client", "agent", "company", "external_payee", "collaborator", "kickback"]),
      }))
      .mutation(({ input }) => dealsParser.updateParticipantType(input.participantId, input.participantType)),
  }),

  // ─── Network Clients (matched from deals) ────────────────────────
  clients: router({
    matchedList: publicProcedure.query(() => dealsParser.getMatchedClients()),
    dealHistory: publicProcedure
      .input(z.object({ contactId: z.number() }))
      .query(({ input }) => dealsParser.getClientDealHistory(input.contactId)),
    linkToContact: protectedProcedure
      .input(z.object({ participantId: z.number(), contactId: z.number() }))
      .mutation(async ({ input }) => {
        await dealsParser.linkDealParticipantToContact(input.participantId, input.contactId);
        await dealsParser.tagContactAsClient(input.contactId);
        return { success: true };
      }),
  }),

  // ─── Data Quality ─────────────────────────────────────────────────
  dataQuality: router({
    report: publicProcedure.query(() => db.getDataQualityReport()),
  }),
});

export type AppRouter = typeof appRouter;
