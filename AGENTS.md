# AGENTS.md

Shared instructions for any coding agent in this repo (Claude Code, Codex, Cursor, etc.). Agent-specific files import this one (`CLAUDE.md` does).

## Overview

CurvyStyle is a POS system. Bun + Turborepo monorepo with two workspaces:

- `apps/api` (`cs-api`) — Hono on Cloudflare Workers, D1 (SQLite) via Drizzle ORM, R2 for product images, JWT via `jose`.
- `apps/web` (`cs-web`) — React 18 + Vite 5 + Ant Design 6 + react-router 7. UI text is Spanish.

The frontend was previously rewritten in Flutter and then reverted back to React; Flutter is gone and only lives in git history.

## Commands

Run from the repo root unless noted (package manager is `bun`).

```bash
bun install
bun run dev            # sets up turbo TUI: API on :3000 + web on :5003 (scripts/dev.mjs kills the process tree on exit)
bun run dev:api        # API only
bun run build          # turbo build (web runs `tsc && vite build`; tsc is strict with noUnusedLocals)
bun run test           # turbo test:run (API only has tests)
bun run db:migrate:local && bun run db:seed:local   # local D1 setup (seed only has payment methods, no users)
```

API-only (`cd apps/api`):

```bash
bun run test:run                                   # vitest in the workerd pool
bunx vitest run src/__tests__/integration/auth.test.ts   # single file
bunx vitest run -t "register"                      # single test by name
bun run lint                                       # prettier --check (CI runs this)
bun run db:generate                                # drizzle-kit: new migration from schema.ts
```

If `vitest` fails with "Workers runtime failed to start", look for stale `wrangler dev` / `workerd` processes left over from `bun run dev:api` and kill them.

## Environment

Each service has its own `.env` (gitignored); copy from `.env.example`.

- `apps/api/.env` — `JWT_SECRET` (read by wrangler dev). Do not create `apps/api/.dev.vars`: wrangler prefers it over `.env`. Production secret: `wrangler secret put JWT_SECRET`.
- `apps/web/.env` — `VITE_API_URL`.

There is no seeded user. For a local admin, call `POST /auth/register` with an admin token, or insert a row directly.

## API architecture

- `src/index.ts` mounts controllers and applies auth middleware by path: `/users`, `/auth/register`, `/auth/generate-password` require admin (`requireAdmin`); `/inventory`, `/sales`, `/finance`, `/history` require any valid JWT (`requireAuth`); `/auth/login`, `/auth/verify-token`, `/files/*` (R2 images) and `/` are public. New routes must be registered here or they are unprotected.
- Modules in `src/modules/{core,inventory,sales,finance,history}` follow `*.controller.ts` (Hono routes, parsing) + `*.service.ts` (Drizzle queries; takes a `DB` argument, no global state).
- `src/db/schema.ts` is the Drizzle schema; tables are prefixed by domain (`core_*`, `inventory_*`, `sales_*`, `finance_*`). Migrations in `apps/api/migrations/` are split per domain (`0000_core` → `0003_finance`) and are hand-ordered by FK dependency.
- Responses use camelCase (`fullName`), except `POST /auth/register`, which takes `full_name`.
- Never return `passwordHash`; `core.service` strips it on create/update.
- Selling a product (`salesService.processSale`) decrements variant stock and writes `inventory_stock_movements` rows; `/history/movements` reads them back.

## Testing quirks

- Tests run inside workerd (`@cloudflare/vitest-pool-workers`); `cloudflare:test` provides the `env` with D1/R2 bindings. They are not type-checked by plain `tsc`.
- `src/__tests__/helpers/db.ts` loads all migration SQL files plus `seed.sql` via `?raw` imports. When you add a migration, add it to `applySchema` there and to the table list in `clearData` (reverse FK order).
- Integration tests call controllers directly (`authController.request(...)`), which bypasses the middleware in `index.ts`; use `app.request(...)` against `src/index.ts` to test auth (see `access-control.test.ts`).

## Web architecture

- `src/modules/<feature>/{pages,components,services}`; each service is a thin `fetch` wrapper that uses `/api/...` (the Vite dev server proxies `/api` → `http://localhost:3000` and strips the prefix). `AuthContext` calls `VITE_API_URL` directly instead.
- The JWT lives in `localStorage` under `TOKEN_KEY` (`src/lib/auth.ts`); services must use `getAuthHeaders()` from there rather than reading storage themselves.
- `src/App.tsx` splits routes into unauthenticated (`/login`) and an authenticated `MainLayout` shell; `/users` is admin-only. `AuthProvider` sits inside Ant Design's `<App>` so it can use `App.useApp()`; use that hook for `message`/`modal` instead of the static `message` import.
- Theme tokens live in `src/styles/theme.ts` and `src/styles/index.css` (`glass-card`, `page-transition`). Layout: fixed `Sider` on `lg+`, `Drawer` menu below.
- Ant Design is `latest` (v6): use `variant="borderless"`, `styles.content`/`styles.container`, `Divider titlePlacement`, `pagination.placement` arrays. Many v5 snippets will not type-check.
- `modules/cash` (Caja) is still a UI stub that does not call the `/finance/*` endpoints the API already provides. `modules/pos/pages/POSPage.tsx` is unused; the live POS is `modules/sales/pages/SalesPage.tsx`.

## CI / Deploy

`.github/workflows/deploy.yml`: on PR and push to `main` it runs API lint + vitest; on push to `main` it deploys the Worker with wrangler (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` secrets). The web app has no deploy pipeline. API reference: `docs/api.md`; deployment notes: `docs/backend-cloudflare-deployment.md`.

## Delegation

Code changes in this repo follow the coordinator/worker flow described in `.agents/skills/delegate-coding/SKILL.md` (mirrored in `.claude/skills/`): investigate and plan first, then delegate the edits to a worker agent.

## Knowledge graph (graphify)

`graphify-out/` holds a committed knowledge graph (`graph.json`, `graph.html`, `GRAPH_REPORT.md`); the cache and dotfiles are ignored. Ignore rules for the graph live in `.graphifyignore`. Each contributor needs the CLI once: `pip install graphifyy`, then `graphify hook install` (rebuilds the graph after commits/checkouts and registers the `graph.json` merge driver, which is local to each clone). `.claude/settings.json` calls `graphify` from PATH. Refresh manually with `graphify update .` (AST-only, no LLM cost).

