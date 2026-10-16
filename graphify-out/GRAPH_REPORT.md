# Graph Report - curvystyle  (2026-10-15)

## Corpus Check
- 82 files · ~41,285 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 451 nodes · 666 edges · 30 communities (19 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2af0c327`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- schema.ts
- scripts
- Módulos
- web/package.json
- db.ts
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
- access-control.test.ts
- cs-web

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `useAuth()` - 13 edges
3. `Backend — Despliegue en Cloudflare Workers` - 12 edges
4. `scripts` - 12 edges
5. `applySchema()` - 11 edges
6. `applySeed()` - 11 edges
7. `insertTestUser()` - 11 edges
8. `scripts` - 11 edges
9. `createDb()` - 10 edges
10. `clearData()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `VariantsListProps` --references--> `Product`  [EXTRACTED]
  apps/web/src/modules/inventory/components/VariantsList.tsx → apps/web/src/types/index.ts
- `AppRoutes()` --calls--> `useAuth()`  [EXTRACTED]
  apps/web/src/App.tsx → apps/web/src/context/AuthContext.tsx
- `getDb()` --calls--> `createDb()`  [EXTRACTED]
  apps/api/src/__tests__/helpers/db.ts → apps/api/src/db/config.ts
- `bearer()` --calls--> `generateToken()`  [EXTRACTED]
  apps/api/src/__tests__/integration/access-control.test.ts → apps/api/src/core/jwt.ts
- `CartItem` --inherits--> `ProductVariant`  [EXTRACTED]
  apps/web/src/modules/sales/pages/SalesPage.tsx → apps/web/src/types/index.ts

## Import Cycles
- None detected.

## Communities (30 total, 5 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.08
Nodes (32): App(), AppRoutes(), AuthContext, AuthContextType, AuthProvider(), useAuth(), User, MainLayout() (+24 more)

### Community 1 - "schema.ts"
Cohesion: 0.09
Nodes (32): hashPassword(), verifyPassword(), createDb(), DB, coreUsers, financeCashSessions, financeCashTransactions, financeReconciliations (+24 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (34): dependencies, drizzle-orm, hono, jose, devDependencies, @cloudflare/vitest-pool-workers, @cloudflare/workers-types, drizzle-kit (+26 more)

### Community 3 - "Módulos"
Cohesion: 0.06
Nodes (35): Archivos (R2), Auth — Autenticación, `DELETE /inventory/:id`, `DELETE /users/:id`, Finance — Caja y Finanzas, `GET /`, `GET /auth/generate-password`, `GET /files/:key` (+27 more)

### Community 4 - "web/package.json"
Cohesion: 0.06
Nodes (32): @ant-design/icons, antd, dependencies, @ant-design/icons, antd, dayjs, react, react-dom (+24 more)

### Community 5 - "db.ts"
Cohesion: 0.40
Nodes (10): applySchema(), applySeed(), clearData(), execStatements(), getDb(), insertTestSession(), insertTestUser(), insertTestUserWithPassword() (+2 more)

### Community 6 - "tasks"
Cohesion: 0.08
Nodes (25): ^build, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, dist/**, test:run, dependsOn, outputs, cache (+17 more)

### Community 7 - "compilerOptions"
Cohesion: 0.09
Nodes (22): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+14 more)

### Community 8 - "Curvystyle API — Documentación"
Cohesion: 0.17
Nodes (12): Autenticación, Curvystyle API — Documentación, Formato de Errores, Modelos de Datos, Orden de Venta (`sales_orders`), Producto (`inventory_products`), Seguridad, Sesión de Caja (`finance_cash_sessions`) (+4 more)

### Community 9 - "scripts"
Cohesion: 0.10
Nodes (20): devDependencies, turbo, turbo, name, packageManager, private, scripts, build (+12 more)

### Community 10 - "Backend — Despliegue en Cloudflare Workers"
Cohesion: 0.05
Nodes (37): Autenticación y permisos, Base de datos, cs-api, Desarrollo, Despliegue, Estructura, Primer usuario administrador, Variables de entorno (+29 more)

### Community 11 - "0001_inventory.sql"
Cohesion: 0.19
Nodes (14): `core_users`, `inventory_adjustments`, `inventory_categories`, `inventory_origins`, `inventory_product_variants`, `inventory_products`, `inventory_stock_movements`, `sales_order_items` (+6 more)

### Community 12 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, lib, module, moduleResolution, noEmit, skipLibCheck, strict, target (+7 more)

### Community 13 - "AGENTS.md"
Cohesion: 0.18
Nodes (9): API architecture, CI / Deploy, Commands, Delegation, Environment, Knowledge graph (graphify), Overview, Testing quirks (+1 more)

### Community 14 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, include, vite.config.ts

### Community 15 - "segurity/password.ts"
Cohesion: 0.90
Nodes (3): esFacilDeDecir(), generarContrasena(), generarContrasenaFacilDeDecir()

### Community 16 - "dev.mjs"
Cohesion: 0.40
Nodes (3): __dirname, root, turbo

### Community 28 - "access-control.test.ts"
Cohesion: 0.24
Nodes (9): AppMiddleware, requireAdmin(), requireAuth(), generateToken(), validateToken(), verifyToken(), app, bearer() (+1 more)

### Community 29 - "cs-web"
Cohesion: 0.29
Nodes (6): Convenciones, cs-web, Desarrollo, Estado, Estructura, Variables de entorno

## Knowledge Gaps
- **215 isolated node(s):** `Estado`, `Requisitos de partida`, `Contexto`, `AuthContextType`, `User` (+210 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 233 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Curvystyle API — Documentación` connect `Curvystyle API — Documentación` to `Backend — Despliegue en Cloudflare Workers`, `Módulos`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Why does `Módulos` connect `Módulos` to `Curvystyle API — Documentación`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **What connects `Estado`, `Requisitos de partida`, `Contexto` to the rest of the system?**
  _215 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.083710407239819 - nodes in this community are weakly interconnected._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08816326530612245 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._
- **Should `Módulos` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._