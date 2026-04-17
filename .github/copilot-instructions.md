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

## Environment Variables

The following environment variables are required (set in `.env` or the hosting environment):

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | MySQL connection string (e.g. `mysql://user:pass@host:3306/dbname`) |
| `JWT_SECRET` | Secret key for signing session cookies |
| `OAUTH_SERVER_URL` | URL of the OAuth provider server |
| `OWNER_OPEN_ID` | The OpenID of the repository/app owner (admin user) |
| `VITE_APP_ID` | Application identifier exposed to the frontend |

Optional variables used by the AI features:

| Variable | Purpose |
|----------|---------|
| `BUILT_IN_FORGE_API_URL` | Internal Forge API base URL |
| `BUILT_IN_FORGE_API_KEY` | API key for the Forge service |

## Application Routes

| Path | Component | Description |
|------|-----------|-------------|
| `/` | `Home` | Main contact search and list view |
| `/zone/:zoneId` | `ZonePage` | Contacts grouped by zone and community |
| `/communities` | `CommunityManagement` | Community rename/merge management |

## Architecture

- **tRPC** is used end-to-end: routers are defined in `server/routers.ts` and consumed via the typed tRPC client in the frontend.
- **Database access** is centralised in `server/db.ts`. All Drizzle queries live there; routers call these functions.
- **Shared types** are exported from `shared/types.ts` and the Drizzle schema (`drizzle/schema.ts`). Import shared types via the `@shared` alias.
- **Frontend path aliases**: `@` → `client/src`, `@shared` → `shared`.
- Authentication is handled via OAuth (see `server/_core/oauth.ts`) with session cookies.

## Database Schema (Key Tables)

- **contacts** — property owners deduplicated by mobile number; `totalProperties` is a cached count.
- **properties** — individual property records linked to a contact via `contactId`.
- **communities** — master project / community names with cached `contactCount` and `propertyCount`.
- **zone_assignments** — maps a `communityName` to a `zoneId` string.
- **contact_notes** — free-text notes attached to a contact.
- **contact_tags** — color-coded labels attached to a contact.

## Coding Conventions

- Use TypeScript throughout; avoid `any`.
- Follow the existing pattern of exporting Drizzle `$inferSelect` / `$inferInsert` types from `drizzle/schema.ts`.
- Server-side database functions go in `server/db.ts`; tRPC procedure definitions go in `server/routers.ts`.
- New UI components should use the existing shadcn/ui primitives in `client/src/components/ui/`.
- Use `zod/v4` for input validation in tRPC procedures (already imported as `import { z } from "zod/v4"`).
- Tests live alongside server code (`server/**/*.test.ts`) and use Vitest. They call tRPC callers directly without a running server.
- **Tests require a live MySQL database** — ensure `DATABASE_URL` is set before running `pnpm test`.
- Run `pnpm format` before committing to keep Prettier formatting consistent.
