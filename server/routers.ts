import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod/v4";
import {
  searchContacts,
  getContactById,
  updateContact,
  listCommunities,
  listZoneAssignments,
  setZoneAssignment,
  removeZoneAssignment,
  bulkSetZoneAssignments,
  getDashboardStats,
  listTags,
  createTag,
  deleteTag,
  getContactTags,
  addTagToContact,
  removeTagFromContact,
  getContactNotes,
  addContactNote,
  updateContactNote,
  deleteContactNote,
  getCommunityDetails,
  renameCommunity,
  mergeCommunities,
  getCommunityBuyerSellerStats,
  normalizeContact,
  findMergeSuggestions,
  mergeContacts,
} from "./db";

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  contacts: router({
    search: publicProcedure
      .input(
        z.object({
          query: z.string().optional(),
          community: z.string().optional(),
          zone: z.string().optional(),
          country: z.string().optional(),
          propertyType: z.string().optional(),
          multiPropertyOnly: z.boolean().optional(),
          sortField: z
            .enum(["name", "totalProperties", "community", "mobile"])
            .optional(),
          sortDir: z.enum(["asc", "desc"]).optional(),
          page: z.number().min(1).optional(),
          pageSize: z.number().min(1).max(200).optional(),
          zoneAssignments: z.record(z.string(), z.string()).optional(),
        })
      )
      .query(async ({ input }) => {
        return searchContacts({
          ...input,
          zoneAssignments: input.zoneAssignments ?? {},
        });
      }),

    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return getContactById(input.id);
      }),

    update: publicProcedure
      .input(
        z.object({
          id: z.number(),
          data: z.object({
            name: z.string().optional(),
            mobile: z.string().optional(),
            whatsapp: z.string().nullable().optional(),
            email: z.string().nullable().optional(),
            secondaryMobile: z.string().nullable().optional(),
            country: z.string().nullable().optional(),
            passportId: z.string().nullable().optional(),
            uaeId: z.string().nullable().optional(),
            birthDate: z.string().nullable().optional(),
          }),
        })
      )
      .mutation(async ({ input }) => {
        const updated = await updateContact(input.id, input.data);
        return updated;
      }),

    normalize: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        return normalizeContact(input.id);
      }),

    mergeSuggestions: publicProcedure
      .input(
        z.object({ limit: z.number().min(1).max(100).optional() }).optional()
      )
      .query(async ({ input }) => {
        return findMergeSuggestions(input?.limit ?? 25);
      }),

    merge: publicProcedure
      .input(
        z.object({
          primaryContactId: z.number(),
          duplicateContactId: z.number(),
          reason: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        return mergeContacts(
          input.primaryContactId,
          input.duplicateContactId,
          input.reason
        );
      }),
  }),

  communities: router({
    list: publicProcedure.query(async () => {
      return listCommunities();
    }),

    details: publicProcedure.query(async () => {
      return getCommunityDetails();
    }),

    rename: publicProcedure
      .input(
        z.object({
          oldName: z.string().min(1),
          newName: z.string().min(1),
        })
      )
      .mutation(async ({ input }) => {
        await renameCommunity(input.oldName, input.newName);
        return { success: true };
      }),

    merge: publicProcedure
      .input(
        z.object({
          sourceNames: z.array(z.string().min(1)).min(1),
          targetName: z.string().min(1),
        })
      )
      .mutation(async ({ input }) => {
        await mergeCommunities(input.sourceNames, input.targetName);
        return { success: true };
      }),

    buyerSellerStats: publicProcedure
      .input(z.object({ communityName: z.string() }))
      .query(async ({ input }) => {
        return getCommunityBuyerSellerStats(input.communityName);
      }),
  }),

  zones: router({
    list: publicProcedure.query(async () => {
      return listZoneAssignments();
    }),

    assign: publicProcedure
      .input(
        z.object({
          communityName: z.string(),
          zoneId: z.string(),
        })
      )
      .mutation(async ({ input }) => {
        await setZoneAssignment(input.communityName, input.zoneId);
        return { success: true };
      }),

    unassign: publicProcedure
      .input(z.object({ communityName: z.string() }))
      .mutation(async ({ input }) => {
        await removeZoneAssignment(input.communityName);
        return { success: true };
      }),

    bulkAssign: publicProcedure
      .input(
        z.object({
          assignments: z.array(
            z.object({
              communityName: z.string(),
              zoneId: z.string(),
            })
          ),
        })
      )
      .mutation(async ({ input }) => {
        await bulkSetZoneAssignments(input.assignments);
        return { success: true };
      }),
  }),

  dashboard: router({
    stats: publicProcedure.query(async () => {
      return getDashboardStats();
    }),
  }),

  tags: router({
    list: publicProcedure.query(async () => {
      return listTags();
    }),

    create: publicProcedure
      .input(
        z.object({
          name: z.string().min(1).max(100),
          color: z.string().min(1).max(20),
        })
      )
      .mutation(async ({ input }) => {
        return createTag(input.name, input.color);
      }),

    delete: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteTag(input.id);
        return { success: true };
      }),

    getForContact: publicProcedure
      .input(z.object({ contactId: z.number() }))
      .query(async ({ input }) => {
        return getContactTags(input.contactId);
      }),

    addToContact: publicProcedure
      .input(
        z.object({
          contactId: z.number(),
          tagId: z.number(),
        })
      )
      .mutation(async ({ input }) => {
        await addTagToContact(input.contactId, input.tagId);
        return { success: true };
      }),

    removeFromContact: publicProcedure
      .input(
        z.object({
          contactId: z.number(),
          tagId: z.number(),
        })
      )
      .mutation(async ({ input }) => {
        await removeTagFromContact(input.contactId, input.tagId);
        return { success: true };
      }),
  }),

  notes: router({
    getForContact: publicProcedure
      .input(z.object({ contactId: z.number() }))
      .query(async ({ input }) => {
        return getContactNotes(input.contactId);
      }),

    create: publicProcedure
      .input(
        z.object({
          contactId: z.number(),
          content: z.string().min(1),
        })
      )
      .mutation(async ({ input }) => {
        return addContactNote(input.contactId, input.content);
      }),

    update: publicProcedure
      .input(
        z.object({
          id: z.number(),
          content: z.string().min(1),
        })
      )
      .mutation(async ({ input }) => {
        return updateContactNote(input.id, input.content);
      }),

    delete: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteContactNote(input.id);
        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
