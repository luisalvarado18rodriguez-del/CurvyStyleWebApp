# Graph Report - curvystyle  (2026-10-16)

## Corpus Check
- 115 files · ~70,161 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 513 nodes · 619 edges · 42 communities (30 shown, 6 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5a8bdcee`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- schema.ts
- scripts
- Autenticación y sesiones
- web/package.json
- Módulos
- tasks
- compilerOptions
- Despliegue del Backend — CurvyStyle API
- scripts
- cs-api
- Curvystyle API — Documentación
- compilerOptions
- AGENTS.md
- compilerOptions
- segurity/password.ts
- 0001-bun-elysia-postgres.md
- CLAUDE.md
- Plan técnico multi-sede
- cashService.ts
- dashboardService.ts
- posService.ts
- Requisitos
- jwt.ts
- cs-web
- Guía del vendedor
- Reglas de negocio
- CurvyStyle
- Procesos del negocio
- mobile
- Guía del administrador
- ADR 0004 — Multi-sede: catálogo único y stock por sede
- src/index.ts
- glosario.md
- Visión del negocio
- CurvyStyle POS

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `useAuth()` - 13 edges
3. `scripts` - 12 edges
4. `scripts` - 11 edges
5. `Plan técnico multi-sede` - 10 edges
6. `tasks` - 10 edges
7. `Despliegue del Backend — CurvyStyle API` - 10 edges
8. `compilerOptions` - 9 edges
9. `Módulos` - 9 edges
10. `getDb()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `VariantsListProps` --references--> `Product`  [EXTRACTED]
  apps/web/src/modules/inventory/components/VariantsList.tsx → apps/web/src/types/index.ts
- `AppRoutes()` --calls--> `useAuth()`  [EXTRACTED]
  apps/web/src/App.tsx → apps/web/src/context/AuthContext.tsx
- `CartItem` --inherits--> `ProductVariant`  [EXTRACTED]
  apps/web/src/modules/sales/pages/SalesPage.tsx → apps/web/src/types/index.ts
- `MainLayout()` --calls--> `useAuth()`  [EXTRACTED]
  apps/web/src/layouts/MainLayout.tsx → apps/web/src/context/AuthContext.tsx
- `LoginPage()` --calls--> `useAuth()`  [EXTRACTED]
  apps/web/src/modules/auth/pages/LoginPage.tsx → apps/web/src/context/AuthContext.tsx

## Import Cycles
- None detected.

## Communities (42 total, 6 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.08
Nodes (32): App(), AppRoutes(), AuthContext, AuthContextType, AuthProvider(), useAuth(), User, MainLayout() (+24 more)

### Community 1 - "schema.ts"
Cohesion: 0.08
Nodes (33): hashPassword(), verifyPassword(), coreUsers, financeCashSessions, financeCashTransactions, financeReconciliations, inventoryAdjustments, inventoryCategories (+25 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (34): dependencies, drizzle-orm, hono, jose, devDependencies, @cloudflare/vitest-pool-workers, @cloudflare/workers-types, drizzle-kit (+26 more)

### Community 3 - "Autenticación y sesiones"
Cohesion: 0.08
Nodes (22): Autenticación y sesiones, Cliente web, Flujos, Límite de intentos, Permisos, Resumen, Revocación, ADR 0003 — Sesiones de servidor con access y refresh tokens (+14 more)

### Community 4 - "web/package.json"
Cohesion: 0.06
Nodes (32): @ant-design/icons, antd, dependencies, @ant-design/icons, antd, dayjs, react, react-dom (+24 more)

### Community 5 - "Módulos"
Cohesion: 0.05
Nodes (37): Archivos (R2), Auth — Autenticación, `DELETE /inventory/:id`, `DELETE /users/:id`, Finance — Caja y Finanzas, `GET /`, `GET /auth/generate-password`, `GET /files/:key` (+29 more)

### Community 6 - "tasks"
Cohesion: 0.08
Nodes (25): ^build, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, dist/**, test:run, dependsOn, outputs, cache (+17 more)

### Community 7 - "compilerOptions"
Cohesion: 0.09
Nodes (22): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+14 more)

### Community 8 - "Despliegue del Backend — CurvyStyle API"
Cohesion: 0.08
Nodes (26): 1. Dependencias, 2. Variables de entorno, 3. Servicios PostgreSQL y Redis, 4. Base de datos, 5. Levantar servidor, Build, Checklist de despliegue, CI/CD (+18 more)

### Community 9 - "scripts"
Cohesion: 0.09
Nodes (21): devDependencies, turbo, name, packageManager, private, scripts, build, db:create-admin (+13 more)

### Community 10 - "cs-api"
Cohesion: 0.22
Nodes (9): Autenticación y permisos, Base de datos, Crear un usuario administrador, cs-api, Desarrollo, Despliegue, Estructura, Testing (+1 more)

### Community 11 - "Curvystyle API — Documentación"
Cohesion: 0.15
Nodes (13): Autenticación y Sesiones, Ciclo de vida de tokens y sesiones, Curvystyle API — Documentación, Formato de Errores, Modelos de Datos, Orden de Venta (`sales_orders`), Producto (`inventory_products`), Seguridad (+5 more)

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

### Community 16 - "0001-bun-elysia-postgres.md"
Cohesion: 0.20
Nodes (8): ADR 0001 — Bun, Elysia y PostgreSQL en una VPS, Consecuencias, Contexto, Decisión, ADR 0002 — Imágenes en Cloudflare R2 por la API S3, Consecuencias, Contexto, Decisión

### Community 18 - "Plan técnico multi-sede"
Cohesion: 0.17
Nodes (12): Cambios en la API, Cambios en la web, Fases, Idea central, Migración de datos, Modelo de datos propuesto, Plan técnico multi-sede, Riesgos (+4 more)

### Community 24 - "Requisitos"
Cohesion: 0.25
Nodes (8): Preguntas abiertas, Qué cambia para cada rol, Requisitos, S1. Stock separado por sede, S2. Caja y ventas por sede, S3. Usuarios en una o varias sedes, S4. Traslados de stock entre sedes, Sedes

### Community 28 - "jwt.ts"
Cohesion: 0.80
Nodes (3): generateToken(), validateToken(), verifyToken()

### Community 29 - "cs-web"
Cohesion: 0.29
Nodes (6): Convenciones, cs-web, Desarrollo, Estado, Estructura, Variables de entorno

### Community 30 - "Guía del vendedor"
Cohesion: 0.29
Nodes (7): Caja, Consultar inventario, Dudas frecuentes, Guía del vendedor, Hacer una venta, Iniciar sesión, Ver el historial

### Community 31 - "Reglas de negocio"
Cohesion: 0.29
Nodes (6): Caja, Inventario, Personas y permisos, Reglas de negocio, Trazabilidad, Ventas

### Community 32 - "CurvyStyle"
Cohesion: 0.29
Nodes (7): CurvyStyle, Documentación, Estructura, Flujo de trabajo en equipo, Puesta en marcha, Scripts de la raíz, Stack

### Community 33 - "Procesos del negocio"
Cohesion: 0.33
Nodes (6): Caja, Historial, Inventario, Procesos del negocio, Traslado de stock entre sedes (con sedes), Venta

### Community 34 - "mobile"
Cohesion: 0.40
Nodes (4): Contexto, Estado, mobile, Requisitos de partida

### Community 35 - "Guía del administrador"
Cohesion: 0.33
Nodes (6): Ajustar stock, Con sedes, Gestionar usuarios, Guía del administrador, Mantener el catálogo, Revisar la actividad

### Community 36 - "ADR 0004 — Multi-sede: catálogo único y stock por sede"
Cohesion: 0.40
Nodes (5): ADR 0004 — Multi-sede: catálogo único y stock por sede, Consecuencias, Contexto, Decisión, Opciones

### Community 39 - "Visión del negocio"
Cohesion: 0.40
Nodes (5): Quién usa el sistema, Qué no cambió, Qué problema resuelve, Qué sí cambió, Visión del negocio

### Community 41 - "CurvyStyle POS"
Cohesion: 0.67
Nodes (3): CurvyStyle POS, Cómo está organizada, Estado del producto

## Knowledge Gaps
- **293 isolated node(s):** `Estructura`, `Stack`, `Puesta en marcha`, `Scripts de la raíz`, `Flujo de trabajo en equipo` (+288 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 307 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Curvystyle API — Documentación` connect `Curvystyle API — Documentación` to `referencia.md`, `Módulos`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Why does `Módulos` connect `Módulos` to `Curvystyle API — Documentación`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Why does `Despliegue del Backend — CurvyStyle API` connect `Despliegue del Backend — CurvyStyle API` to `referencia.md`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **What connects `Estructura`, `Stack`, `Puesta en marcha` to the rest of the system?**
  _293 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.083710407239819 - nodes in this community are weakly interconnected._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0841813135985199 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._