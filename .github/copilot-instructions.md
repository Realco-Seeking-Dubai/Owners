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
| Build for production | `pnpm build` |
| Type-check | `pnpm check` |
| Run tests | `pnpm test` |
| Format code | `pnpm format` |
| Generate & run DB migrations | `pnpm db:push` |

## Architecture

- **tRPC** is used end-to-end: routers are defined in `server/routers.ts` and consumed via the typed tRPC client in the frontend.
- **Database access** is centralised in `server/db.ts`. All Drizzle queries live there; routers call these functions.
- **Shared types** are exported from `shared/types.ts` and the Drizzle schema (`drizzle/schema.ts`). Import shared types via the `@shared` alias.
- **Frontend path aliases**: `@` → `client/src`, `@shared` → `shared`.
- Authentication is handled via OAuth (see `server/_core/oauth.ts`) with session cookies.

## Environment Variables

The following environment variables are required for the server:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | MySQL connection string (e.g. `mysql://user:pass@host/dbname`) |
| `JWT_SECRET` | Secret used to sign session cookies |
| `OAUTH_SERVER_URL` | URL of the OAuth provider for authentication |
| `OWNER_OPEN_ID` | OpenID of the initial admin user |
| `VITE_APP_ID` | Application ID (used by the frontend) |
| `BUILT_IN_FORGE_API_URL` | (Optional) Custom LLM API base URL |
| `BUILT_IN_FORGE_API_KEY` | API key for the LLM service (Forge/OpenAI-compatible) |

The app runs without a database connection — all DB functions return empty results gracefully — so the dev server starts without `DATABASE_URL`, but data operations will be no-ops.

## Testing

- Tests live in `server/**/*.test.ts` and run with Vitest (`pnpm test`).
- **DB-dependent tests** (e.g. `contacts.test.ts`, `zones`, `dashboard`) require a running, seeded MySQL database. They will fail with empty results or `null` when `DATABASE_URL` is not set — this is expected in CI without a database.
- **Schema/unit tests** (e.g. `notes-tags.test.ts`, `db.bulkSetZoneAssignments.test.ts`, `auth.logout.test.ts`) do not require a database and should always pass.
- Test files are excluded from TypeScript checking (`tsconfig.json` excludes `**/*.test.ts`); Vitest runs them at runtime.
- When writing tests, call tRPC procedures via `appRouter.createCaller(ctx)` — no running server is needed.

## Notable API Patterns

- **`contacts.update`** uses a nested `data` object: `{ id, data: { name?, email?, ... } }`. Do not pass fields directly at the top level alongside `id`.
- **`contacts.search`** accepts `zoneAssignments` as a `Record<string, string>` to filter by zone. Default is `{}`.
- **`contacts.merge`** merges a duplicate contact into a primary, migrating all properties, tags, notes, and community links.
- **`contacts.normalize`** cleans phone/email/name fields and appends an `[AI]` history note.
- All tRPC procedures are currently `publicProcedure` (no auth required); the auth context (`ctx.user`) is available for future auth gating.

## Coding Conventions

- Use TypeScript throughout; avoid `any`.
- Follow the existing pattern of exporting Drizzle `$inferSelect` / `$inferInsert` types from `drizzle/schema.ts`.
- Server-side database functions go in `server/db.ts`; tRPC procedure definitions go in `server/routers.ts`.
- New UI components should use the existing shadcn/ui primitives in `client/src/components/ui/`.
- Use `zod/v4` for input validation in tRPC procedures (already imported as `import { z } from "zod/v4"`).
- Tests live alongside server code (`server/**/*.test.ts`) and use Vitest. They call tRPC callers directly without a running server.
- Run `pnpm format` before committing to keep Prettier formatting consistent.
