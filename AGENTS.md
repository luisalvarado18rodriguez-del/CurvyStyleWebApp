# AGENTS.md

Shared instructions for any coding agent in this repo (Claude Code, Codex, Cursor, etc.). Agent-specific files import this one (`CLAUDE.md` does).

## Overview

CurvyStyle is a POS system. Bun + Turborepo monorepo with two workspaces:

- `apps/api` (`cs-api`) — Bun + Elysia, PostgreSQL via Drizzle ORM, Redis for sessions, Cloudflare R2 for images (S3 API), JWT via `jose`.
- `apps/web` (`cs-web`) — React 18 + Vite 5 + Ant Design 6 + react-router 7. UI text is Spanish.

The frontend was previously rewritten in Flutter and then reverted back to React; Flutter is gone and only lives in git history.

## Commands

Run from the repo root unless noted (package manager is `bun`).

```bash
bun install
bun run dev            # sets up turbo TUI: API on :3000 + web on :5003
bun run dev:api        # API only
bun run dev:docs       # docs site on :3002
bun run build          # turbo build (web runs `tsc && vite build`; tsc is strict with noUnusedLocals)
bun run test           # turbo test (API only has tests, uses bun:test)
bun run db:migrate && bun run db:seed   # PostgreSQL setup (seed only has payment methods, no users)
bun run db:create-admin                 # Create first admin user interactively
```

API-only (`cd apps/api`):

```bash
bun test                                          # bun:test runner
bun test create-admin                             # single test by name/pattern
bun run lint                                      # prettier --check (CI runs this)
bun run db:generate                               # drizzle-kit: new migration from schema.ts
bun run db:purge-sessions                         # cleanup expired sessions
```

PostgreSQL and Redis must be accessible. For local development, use `docker-compose.dev.yml` from the repo root:
```bash
docker compose -f docker-compose.dev.yml up -d
```

## Environment

Each service has its own `.env` (gitignored); copy from `.env.example`.

- `apps/api/.env` — All variables documented in `docs/operacion/despliegue.md`. Notably: `JWT_SECRET`, `DB_*`, `REDIS_URL`, `R2_*`.
- `apps/web/.env` — `VITE_API_URL`.

For a local admin, use `bun run db:create-admin` or pass `--email` and `--name` flags. Subsequent users are created from the web UI (requires admin).

## API architecture

- `src/index.ts` exports the Elysia `app`, which mounts route groups: `/users`, `/auth/register`, `/auth/generate-password` require admin via `guard.requireAdmin`; `/inventory`, `/sales`, `/finance`, `/history` require any valid JWT via `guard.requireAuth`; `/auth/login`, `/auth/refresh`, `/auth/logout`, `/files/*` (R2 images) and `/` are public. New routes must be registered with their guard, or they default to public.
- `src/server.ts` starts the server, manages session purging, and handles graceful shutdown.
- `src/config.ts` provides typed config from environment variables; never access `process.env` directly elsewhere.
- `src/core/` contains: `jwt.ts` (sign/verify tokens), `password.ts` (PBKDF2 hashing), `auth.guard.ts` (route protection), `session.ts` (server-side sessions in PostgreSQL + Redis), `redis.ts` (Redis client), `storage.ts` (S3/R2 client).
- Modules in `src/modules/{core,inventory,sales,finance,history}` follow `*.routes.ts` (Elysia routes, parsing, guard attachment) + `*.service.ts` (Drizzle queries; takes a `DB` argument, no global state).
- `src/db/schema.ts` is the Drizzle schema; tables are prefixed by domain (`core_*`, `inventory_*`, `sales_*`, `finance_*`). Migrations in `apps/api/migrations/` are split per domain (`0000_core` → `0003_finance`) and are hand-ordered by FK dependency.
- Responses use camelCase (`fullName`), except `POST /auth/register`, which takes `full_name`.
- Never return `passwordHash`; `core.service` strips it on create/update.
- Selling a product (`salesService.processSale`) needs an open cash session of the seller, prices items from the database (clients send only `variantId` + `quantity`), takes stock with a guarded UPDATE, checks that payments add up, adds cash payments to the session's `expected_balance` and writes `inventory_stock_movements` rows; `/history/movements` reads them back. Stock adjustments and initial stock also write movements (`ADJUSTMENT`, `INITIAL`).
- Inventory writes are admin only; sellers send stock difference reports (`/inventory/reports`) that an admin approves or rejects.
- Errors: throw `AppError` (`core/errors.ts`) for anything the client may read; any other error becomes a generic 500 with an `errorId`. Authentication runs in the guard's `transform` hook, before body validation.
- Request bodies are validated with `t.Object` in each route. Sensitive actions call `audit()` (`core/audit.ts`), readable at `GET /audit`.
- The client IP comes from `core/client-ip.ts` (`TRUSTED_PROXIES`); rate limits live in `core/rate-limit.ts` and fall back to memory when Redis is down.

## Testing quirks

- Tests run with `bun:test` (not Vitest). TypeScript is checked on the fly.
- `src/__tests__/helpers/db.ts` creates an isolated PostgreSQL schema per test file and applies every migration. When you add a table, add it to the table list in `clearData` (reverse FK order). The helper refuses `localhost`, so point `DB_HOST` at an alias (CI uses `pgtest` in `/etc/hosts`) and run with `NODE_ENV=test`.
- Unit tests can inject dependencies (e.g., a fake Redis client or in-memory store) to avoid external services. Never require live Redis/R2 in tests.
- Integration tests call `app.request(...)` directly to test full routes with guards; this bypasses HTTP/CORS but tests the actual Elysia instance.

## Web architecture

- `src/modules/<feature>/{pages,components,services}`; each service is a thin `fetch` wrapper that uses `/api/...` (the Vite dev server proxies `/api` → `http://localhost:3000` and strips the prefix). `AuthContext` calls `VITE_API_URL` directly instead.
- The access token lives in `localStorage` under `TOKEN_KEY` (`src/lib/auth.ts`); the refresh token is an HttpOnly cookie (`X-Session-Transport: cookie`, `credentials: 'include'`). Services must use `getAuthHeaders()`/`apiFetch` from there rather than reading storage themselves. Product images resolve through `lib/images.ts`.
- `src/App.tsx` splits routes into unauthenticated (`/login`) and an authenticated `MainLayout` shell; `/users` is admin-only. `AuthProvider` sits inside Ant Design's `<App>` so it can use `App.useApp()`; use that hook for `message`/`modal` instead of the static `message` import.
- Theme tokens live in `src/styles/theme.ts` and `src/styles/index.css` (`glass-card`, `page-transition`). Layout: fixed `Sider` on `lg+`, `Drawer` menu below.
- Ant Design is `latest` (v6): use `variant="borderless"`, `styles.content`/`styles.container`, `Divider titlePlacement`, `pagination.placement` arrays. Many v5 snippets will not type-check.
- `modules/cash` (Caja) drives `/finance/*` (open, movements, count, close). The dashboard reads `GET /sales/summary`. `modules/pos/pages/POSPage.tsx` is unused; the live POS is `modules/sales/pages/SalesPage.tsx`.
- The future mobile app's contract with the API is in `docs/arquitectura/app-movil.md`.

## Docs site

Documentation content lives in the root `docs/` folder (Spanish Markdown, parsed as CommonMark, sidebar from `_category_.json` + `sidebar_position`). `apps/docs` (`cs-docs`) is the Docusaurus site that serves it (`bun run dev:docs` → :3002; `bun run build` fails on broken links). Its image is built by `apps/docs/Dockerfile` with the repo root as context.

## CI / Deploy

`.github/workflows/deploy.yml`: on PR and push to `main` it runs API lint, tests (with a PostgreSQL service container), TypeScript check, and web build. On push to `main` it also builds a Docker image (TODO: push to registry + Dokploy webhook). The web app has no deploy pipeline. API reference: `docs/api/referencia.md`; deployment notes: `docs/operacion/despliegue.md` (Dokploy, Docker, VPS setup).

## Delegation

Code changes in this repo follow the coordinator/worker flow described in `.agents/skills/delegate-coding/SKILL.md` (mirrored in `.claude/skills/`): investigate and plan first, then delegate the edits to a worker agent.

## Knowledge graph (graphify)

`graphify-out/` holds a committed knowledge graph (`graph.json`, `graph.html`, `GRAPH_REPORT.md`); the cache and dotfiles are ignored. Ignore rules for the graph live in `.graphifyignore`. Each contributor needs the CLI once: `pip install graphifyy`, then `graphify hook install` (rebuilds the graph after commits/checkouts and registers the `graph.json` merge driver, which is local to each clone). `.claude/settings.json` calls `graphify` from PATH. Refresh manually with `graphify update .` (AST-only, no LLM cost).

