# Copilot Instructions

## Project Overview

**realestate-contacts** is a real estate contact management application for tracking property owners, communities, zones, tags, and notes. It features contact search, deduplication/merging, community management, and zone assignment workflows.

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, shadcn/ui (Radix UI), TanStack Query, tRPC client, Wouter (routing), Framer Motion
- **Backend**: Node.js, Express, tRPC, Drizzle ORM, MySQL (via `mysql2`)
- **Build tooling**: Vite (frontend), esbuild (server bundle), tsx (dev server)
- **Testing**: Vitest
- **Package manager**: pnpm

## Repository Structure

```
client/src/          # React frontend
  pages/             # Top-level page components
  components/        # Reusable UI components
  hooks/             # Custom React hooks
  contexts/          # React context providers
  lib/               # Utilities and tRPC client setup
server/              # Express + tRPC backend
  _core/             # Framework internals (auth, env, trpc setup, etc.)
  db.ts              # All database query functions
  routers.ts         # tRPC router definitions
  *.test.ts          # Server-side tests
shared/              # Types and constants shared between client and server
drizzle/             # Database schema and migrations
```

## Commands

| Task | Command |
|------|---------|
| Start dev server | `pnpm dev` |
| Start production server | `pnpm start` |
| Build for production | `pnpm build` |
| Type-check | `pnpm check` |
| Run tests | `pnpm test` |
| Format code | `pnpm format` |
| Generate & run DB migrations | `pnpm db:push` |

## Application Routes

| Path | Component | Description |
|------|-----------|-------------|
| `/` | `Home` | Main contact search and list view |
| `/zone/:zoneId` | `ZonePage` | Contacts grouped by zone and community |
| `/communities` | `CommunityManagement` | Community rename/merge management |

## Architecture

- **tRPC** is used end-to-end: routers are defined in `server/routers.ts` and consumed via the typed tRPC client in the frontend.
- **Database access** is centralised in `server/db.ts`. All Drizzle queries live there; routers call these functions.
- **Shared types** are exported from `shared/types.ts` and the Drizzle schema (`drizzle/schema.ts`). Use the `@shared` alias only for the `shared/` directory; import Drizzle schema types via relative paths.
- **Frontend path aliases**: `@` → `client/src`, `@shared` → `shared`.
- Authentication is handled via OAuth (see `server/_core/oauth.ts`) with session cookies.

## Environment Variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | MySQL connection string (e.g. `mysql://user:pass@host/db`) |
| `JWT_SECRET` | Secret used to sign session cookies |
| `VITE_APP_ID` | App identifier exposed to the frontend via Vite |
| `OAUTH_SERVER_URL` | Base URL of the OAuth provider |
| `OWNER_OPEN_ID` | OpenID of the repo owner (used to assign admin role) |
| `BUILT_IN_FORGE_API_URL` | Internal Forge API base URL |
| `BUILT_IN_FORGE_API_KEY` | API key for the Forge API |

All variables are read in `server/_core/env.ts` and exposed as the `ENV` object.

## Database Schema (Key Tables)

- **contacts** — property owners deduplicated by mobile number; `totalProperties` is a cached count.
- **properties** — individual property records linked to a contact via `contactId`.
- **communities** — master project / community names with cached `contactCount` and `propertyCount`.
- **zone_assignments** — maps a `communityName` to a `zoneId` string.
- **contact_notes** — free-text notes attached to a contact.
- **contact_tags** — color-coded labels attached to a contact.

## Testing Guidance

- Tests live in `server/**/*.test.ts` and run with `pnpm test` (Vitest).
- Tests call tRPC callers directly via `appRouter.createCaller(ctx)` — **no running server or database is required** for most tests.
- Tests that query data (e.g. `contacts.search`, `notes.getForContact`) work against the real database when `DATABASE_URL` is set; they gracefully return empty arrays when the DB is absent.
- `contacts.test.ts` uses in-memory mocks, so the suite passes without a live database.
- Tests that mutate data (e.g. `contacts.update`, `notes.create`) will throw on missing FK constraints or a missing DB — wrap them in `try/catch` and assert `e.message` is defined.
- Use `createPublicContext()` for unauthenticated procedures and a context with a populated `user` object for auth-gated procedures.

## Notable API Patterns

- **`contacts.update` uses a nested `data` wrapper.** The input shape is `{ id: number, data: { name?, mobile?, email?, ... } }`, not a flat object. Always pass fields inside `data`:
  ```ts
  caller.contacts.update({ id: 1, data: { name: "Alice" } });
  ```
- **`contacts.search` returns `{ contacts, total }`** — a paginated result object, not a plain array.
- **`zones.bulkAssign` accepts an `assignments` array** of `{ communityName, zoneId }` pairs for batch zone updates.
- All mutations return `{ success: true }` on success unless they return the updated entity.

## Auth & Workflow Notes

- Authentication uses OAuth via `server/_core/oauth.ts`. The session is stored in a signed cookie (`COOKIE_NAME` from `@shared/const`).
- The `publicProcedure` in tRPC allows unauthenticated access; there is no separate `protectedProcedure` — auth checks are done inside handlers when needed.
- `ctx.user` is `null` for unauthenticated requests and a `User` object for authenticated ones.
- The `OWNER_OPEN_ID` env var is compared against the OAuth `openId` claim to grant the `admin` role on first login.

## Coding Conventions

- Use TypeScript throughout; avoid `any`.
- Follow the existing pattern of exporting Drizzle `$inferSelect` / `$inferInsert` types from `drizzle/schema.ts`.
- Server-side database functions go in `server/db.ts`; tRPC procedure definitions go in `server/routers.ts`.
- New UI components should use the existing shadcn/ui primitives in `client/src/components/ui/`.
- Use `zod/v4` for input validation in tRPC procedures (already imported as `import { z } from "zod/v4"`).
- Tests live alongside server code (`server/**/*.test.ts`) and use Vitest. They call tRPC callers directly without a running server.
- Run `pnpm format` before committing to keep Prettier formatting consistent.
