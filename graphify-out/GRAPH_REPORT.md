# Graph Report - curvystyle  (2026-10-15)

## Corpus Check
- 79 files · ~40,101 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 429 nodes · 644 edges · 28 communities (17 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `d329500d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- src/index.ts
- scripts
- Módulos
- web/package.json
- schema.ts
- tasks
- compilerOptions
- Curvystyle API — Documentación
- scripts
- Backend — Despliegue en Cloudflare Workers
- 0001_inventory.sql
- compilerOptions
- AGENTS.md
- compilerOptions
- segurity/password.ts
- dev.mjs
- CLAUDE.md
- types.d.ts
- cashService.ts
- dashboardService.ts
- posService.ts

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `useAuth()` - 13 edges
3. `scripts` - 12 edges
4. `Backend — Despliegue en Cloudflare Workers` - 12 edges
5. `applySchema()` - 11 edges
6. `applySeed()` - 11 edges
7. `insertTestUser()` - 11 edges
8. `scripts` - 11 edges
9. `getDb()` - 10 edges
10. `clearData()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `getDb()` --calls--> `createDb()`  [EXTRACTED]
  apps/api/src/__tests__/helpers/db.ts → apps/api/src/db/config.ts
- `bearer()` --calls--> `generateToken()`  [EXTRACTED]
  apps/api/src/__tests__/integration/access-control.test.ts → apps/api/src/core/jwt.ts
- `AppRoutes()` --calls--> `useAuth()`  [EXTRACTED]
  apps/web/src/App.tsx → apps/web/src/context/AuthContext.tsx
- `VariantsListProps` --references--> `Product`  [EXTRACTED]
  apps/web/src/modules/inventory/components/VariantsList.tsx → apps/web/src/types/index.ts
- ``inventory_adjustments`` --references--> ``core_users``  [EXTRACTED]
  apps/api/migrations/0001_inventory.sql → apps/api/migrations/0000_core.sql

## Import Cycles
- None detected.

## Communities (28 total, 5 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.08
Nodes (32): App(), AppRoutes(), AuthContext, AuthContextType, AuthProvider(), useAuth(), User, MainLayout() (+24 more)

### Community 1 - "src/index.ts"
Cohesion: 0.10
Nodes (27): AppMiddleware, requireAdmin(), requireAuth(), generateToken(), validateToken(), verifyToken(), hashPassword(), verifyPassword() (+19 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (34): dependencies, drizzle-orm, hono, jose, devDependencies, @cloudflare/vitest-pool-workers, @cloudflare/workers-types, drizzle-kit (+26 more)

### Community 3 - "Módulos"
Cohesion: 0.06
Nodes (35): Archivos (R2), Auth — Autenticación, `DELETE /inventory/:id`, `DELETE /users/:id`, Finance — Caja y Finanzas, `GET /`, `GET /auth/generate-password`, `GET /files/:key` (+27 more)

### Community 4 - "web/package.json"
Cohesion: 0.06
Nodes (32): @ant-design/icons, antd, dependencies, @ant-design/icons, antd, dayjs, react, react-dom (+24 more)

### Community 5 - "schema.ts"
Cohesion: 0.16
Nodes (24): financeCashSessions, financeCashTransactions, financeReconciliations, inventoryAdjustments, inventoryCategories, inventoryOrigins, inventoryProducts, inventoryProductVariants (+16 more)

### Community 6 - "tasks"
Cohesion: 0.08
Nodes (25): ^build, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, dist/**, test:run, dependsOn, outputs, cache (+17 more)

### Community 7 - "compilerOptions"
Cohesion: 0.09
Nodes (22): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+14 more)

### Community 8 - "Curvystyle API — Documentación"
Cohesion: 0.10
Nodes (18): Autenticación, Curvystyle API — Documentación, Formato de Errores, Modelos de Datos, Orden de Venta (`sales_orders`), Producto (`inventory_products`), Seguridad, Sesión de Caja (`finance_cash_sessions`) (+10 more)

### Community 9 - "scripts"
Cohesion: 0.10
Nodes (20): devDependencies, turbo, turbo, name, packageManager, private, scripts, build (+12 more)

### Community 10 - "Backend — Despliegue en Cloudflare Workers"
Cohesion: 0.11
Nodes (19): Arquitectura del código, Autenticación (PBKDF2 en lugar de bcrypt), Backend — Despliegue en Cloudflare Workers, Base de datos (D1 / SQLite), Comandos de despliegue, Configuración (`wrangler.toml`), Diferencias con PostgreSQL, Endpoints (+11 more)

### Community 11 - "0001_inventory.sql"
Cohesion: 0.19
Nodes (14): `core_users`, `inventory_adjustments`, `inventory_categories`, `inventory_origins`, `inventory_product_variants`, `inventory_products`, `inventory_stock_movements`, `sales_order_items` (+6 more)

### Community 12 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, lib, module, moduleResolution, noEmit, skipLibCheck, strict, target (+7 more)

### Community 13 - "AGENTS.md"
Cohesion: 0.20
Nodes (8): API architecture, CI / Deploy, Commands, Delegation, Environment, Overview, Testing quirks, Web architecture

### Community 14 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, include, vite.config.ts

### Community 15 - "segurity/password.ts"
Cohesion: 0.90
Nodes (3): esFacilDeDecir(), generarContrasena(), generarContrasenaFacilDeDecir()

### Community 16 - "dev.mjs"
Cohesion: 0.40
Nodes (3): __dirname, root, turbo

## Knowledge Gaps
- **200 isolated node(s):** `name`, `version`, `dev`, `deploy`, `test` (+195 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 217 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Módulos` connect `Módulos` to `Curvystyle API — Documentación`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Why does `Curvystyle API — Documentación` connect `Curvystyle API — Documentación` to `Módulos`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Why does `Backend — Despliegue en Cloudflare Workers` connect `Backend — Despliegue en Cloudflare Workers` to `Curvystyle API — Documentación`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **What connects `name`, `version`, `dev` to the rest of the system?**
  _200 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.083710407239819 - nodes in this community are weakly interconnected._
- **Should `src/index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10204081632653061 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._