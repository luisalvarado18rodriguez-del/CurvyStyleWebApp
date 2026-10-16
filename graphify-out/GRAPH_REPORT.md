# Graph Report - curvystyle  (2026-10-16)

## Corpus Check
- 115 files · ~70,161 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 808 nodes · 1294 edges · 67 communities (53 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.83)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `251d98bc`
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
- auth.routes.ts
- 0001-bun-elysia-postgres.md
- CLAUDE.md
- Plan técnico multi-sede
- cashService.ts
- dashboardService.ts
- posService.ts
- Requisitos
- http.unit.test.ts
- cs-web
- Guía del vendedor
- Reglas de negocio
- CurvyStyle
- Procesos del negocio
- referencia.md
- Guía del administrador
- ADR 0004 — Multi-sede: catálogo único y stock por sede
- connection.ts
- glosario.md
- Visión del negocio
- dependencies
- CurvyStyle POS
- session.ts
- 0000_yummy_thunderball.sql
- redis.ts
- auth.guard.ts
- storage.ts
- session.test.ts
- db.ts
- docs/tsconfig.json
- Modelo de datos
- src/index.ts
- email-service.ts
- R2Storage
- api.test.ts
- sales.service.ts
- Inventory — Inventario
- finance.service.ts
- Auth — Autenticación
- Finance — Caja y Finanzas
- inventory.service.ts
- Modelos de Datos
- Users — Gestión de Usuarios
- createPool
- "core_sessions"
- docusaurus.config.ts
- sidebars.ts

## God Nodes (most connected - your core abstractions)
1. `DB` - 19 edges
2. `compilerOptions` - 16 edges
3. `configServer` - 15 edges
4. `createApp()` - 14 edges
5. `scripts` - 13 edges
6. `useAuth()` - 13 edges
7. `apiFetch()` - 13 edges
8. `CacheClient` - 12 edges
9. `InMemoryCache` - 12 edges
10. `Storage` - 11 edges

## Surprising Connections (you probably didn't know these)
- `cachedBearer()` --calls--> `sessionCacheKey()`  [EXTRACTED]
  apps/api/src/__tests__/helpers/auth.ts → apps/api/src/core/session.ts
- `bearer()` --calls--> `cachedBearer()`  [EXTRACTED]
  apps/api/src/__tests__/integration/api.test.ts → apps/api/src/__tests__/helpers/auth.ts
- `bearer()` --calls--> `cachedBearer()`  [EXTRACTED]
  apps/api/src/__tests__/integration/http.unit.test.ts → apps/api/src/__tests__/helpers/auth.ts
- `sessionRow()` --calls--> `getDb()`  [EXTRACTED]
  apps/api/src/__tests__/integration/session.test.ts → apps/api/src/__tests__/helpers/db.ts
- `applySchema()` --calls--> `createPool()`  [EXTRACTED]
  apps/api/src/__tests__/helpers/db.ts → apps/api/src/db/connection.ts

## Import Cycles
- None detected.

## Communities (67 total, 9 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.07
Nodes (45): App(), AppRoutes(), AuthContext, AuthContextType, AuthProvider(), useAuth(), User, MainLayout() (+37 more)

### Community 1 - "schema.ts"
Cohesion: 0.13
Nodes (12): financeCashSessions, financeCashTransactions, financeReconciliations, inventoryAdjustments, inventoryCategories, inventoryOrigins, inventoryProducts, inventoryProductVariants (+4 more)

### Community 2 - "scripts"
Cohesion: 0.06
Nodes (35): dependencies, drizzle-orm, elysia, @elysiajs/cors, jose, nodemailer, devDependencies, drizzle-kit (+27 more)

### Community 3 - "Autenticación y sesiones"
Cohesion: 0.15
Nodes (11): Autenticación y sesiones, Cliente web, Flujos, Límite de intentos, Permisos, Resumen, Revocación, ADR 0003 — Sesiones de servidor con access y refresh tokens (+3 more)

### Community 4 - "web/package.json"
Cohesion: 0.06
Nodes (32): @ant-design/icons, antd, dependencies, @ant-design/icons, antd, dayjs, react, react-dom (+24 more)

### Community 5 - "Módulos"
Cohesion: 0.20
Nodes (10): Archivos (R2), `GET /`, `GET /files/:key`, `GET /history/movements`, `GET /sales/payment-methods`, Health Check, History — Historial, Módulos (+2 more)

### Community 6 - "tasks"
Cohesion: 0.12
Nodes (17): dist/**, dependsOn, outputs, cache, cache, cache, persistent, ^build (+9 more)

### Community 7 - "compilerOptions"
Cohesion: 0.09
Nodes (22): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+14 more)

### Community 8 - "Despliegue del Backend — CurvyStyle API"
Cohesion: 0.07
Nodes (27): 1. Dependencias, 2. Variables de entorno, 3. Servicios PostgreSQL y Redis, 4. Base de datos, 5. Levantar servidor, Build, Checklist de despliegue, CI/CD (+19 more)

### Community 9 - "scripts"
Cohesion: 0.09
Nodes (21): devDependencies, turbo, turbo, name, packageManager, private, scripts, build (+13 more)

### Community 10 - "cs-api"
Cohesion: 0.22
Nodes (9): Autenticación y permisos, Base de datos, Crear un usuario administrador, cs-api, Desarrollo, Despliegue, Estructura, Testing (+1 more)

### Community 11 - "Curvystyle API — Documentación"
Cohesion: 0.29
Nodes (7): Autenticación y Sesiones, Ciclo de vida de tokens y sesiones, Curvystyle API — Documentación, Formato de Errores, Seguridad, Visión General, Índice

### Community 12 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, lib, module, moduleResolution, noEmit, skipLibCheck, strict, target (+6 more)

### Community 13 - "AGENTS.md"
Cohesion: 0.18
Nodes (10): API architecture, CI / Deploy, Commands, Delegation, Docs site, Environment, Knowledge graph (graphify), Overview (+2 more)

### Community 14 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, allowSyntheticDefaultImports, composite, module, moduleResolution, skipLibCheck, include, vite.config.ts

### Community 15 - "auth.routes.ts"
Cohesion: 0.07
Nodes (39): authenticate(), generateAccessToken(), hashPassword(), verifyPassword(), hitRateLimit(), RateLimitResult, CacheClient, esFacilDeDecir() (+31 more)

### Community 16 - "0001-bun-elysia-postgres.md"
Cohesion: 0.20
Nodes (8): ADR 0001 — Bun, Elysia y PostgreSQL en una VPS, Consecuencias, Contexto, Decisión, ADR 0002 — Imágenes en Cloudflare R2 por la API S3, Consecuencias, Contexto, Decisión

### Community 18 - "Plan técnico multi-sede"
Cohesion: 0.17
Nodes (12): Cambios en la API, Cambios en la web, Fases, Idea central, Migración de datos, Modelo de datos propuesto, Plan técnico multi-sede, Riesgos (+4 more)

### Community 24 - "Requisitos"
Cohesion: 0.25
Nodes (8): Preguntas abiertas, Qué cambia para cada rol, Requisitos, S1. Stock separado por sede, S2. Caja y ventas por sede, S3. Usuarios en una o varias sedes, S4. Traslados de stock entre sedes, Sedes

### Community 28 - "http.unit.test.ts"
Cohesion: 0.18
Nodes (12): configServer, AccessTokenClaims, encodeKey(), generateToken(), validateToken(), verifyToken(), cachedBearer(), app (+4 more)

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

### Community 34 - "referencia.md"
Cohesion: 0.27
Nodes (4): Contexto, Estado, mobile, Requisitos de partida

### Community 35 - "Guía del administrador"
Cohesion: 0.33
Nodes (6): Ajustar stock, Con sedes, Gestionar usuarios, Guía del administrador, Mantener el catálogo, Revisar la actividad

### Community 36 - "ADR 0004 — Multi-sede: catálogo único y stock por sede"
Cohesion: 0.40
Nodes (5): ADR 0004 — Multi-sede: catálogo único y stock por sede, Consecuencias, Contexto, Decisión, Opciones

### Community 37 - "connection.ts"
Cohesion: 0.24
Nodes (11): closeCache(), purgeExpiredSessions(), closeDb(), DB, getDb(), salesPaymentMethods, app, historyService (+3 more)

### Community 39 - "Visión del negocio"
Cohesion: 0.40
Nodes (5): Quién usa el sistema, Qué no cambió, Qué problema resuelve, Qué sí cambió, Visión del negocio

### Community 40 - "dependencies"
Cohesion: 0.07
Nodes (28): dependencies, @docusaurus/core, @docusaurus/preset-classic, @easyops-cn/docusaurus-search-local, prism-react-renderer, react, react-dom, devDependencies (+20 more)

### Community 41 - "CurvyStyle POS"
Cohesion: 0.67
Nodes (3): CurvyStyle POS, Cómo está organizada, Estado del producto

### Community 42 - "session.ts"
Cohesion: 0.20
Nodes (23): withCacheFallback(), BROWSERS, createSession(), createSessionService(), deviceLabel(), findLiveSession(), forget(), hashesMatch() (+15 more)

### Community 43 - "0000_yummy_thunderball.sql"
Cohesion: 0.11
Nodes (22): "core_users", "finance_cash_sessions", "finance_cash_transactions", "finance_reconciliations", "inventory_adjustments", "inventory_categories", "inventory_origins", "inventory_product_variants" (+14 more)

### Community 44 - "redis.ts"
Cohesion: 0.15
Nodes (12): activeCache(), bounded(), cache, CacheUnavailableError, createRedisCache(), run(), InMemoryCache, MemoryEntry (+4 more)

### Community 45 - "auth.guard.ts"
Cohesion: 0.19
Nodes (11): AuthGuard, AuthUser, SessionChecker, activeSession(), attempt(), CloseInput, createFinanceRoutes(), OpenInput (+3 more)

### Community 46 - "storage.ts"
Cohesion: 0.21
Nodes (9): activeStorage(), buildObjectKey(), createStorage(), ObjectData, StoredObject, ProductInput, ProductUpdate, StockInput (+1 more)

### Community 47 - "session.test.ts"
Cohesion: 0.22
Nodes (12): coreSessions, getDb(), bearer(), downCache, getWith(), login(), noStorage, post() (+4 more)

### Community 48 - "db.ts"
Cohesion: 0.45
Nodes (8): applySchema(), applySeed(), clearData(), disposeTestDb(), insertTestSession(), insertTestUser(), insertTestVariant(), tableNames

### Community 49 - "docs/tsconfig.json"
Cohesion: 0.15
Nodes (12): compilerOptions, baseUrl, strict, exclude, extends, include, build, src (+4 more)

### Community 50 - "Modelo de datos"
Cohesion: 0.15
Nodes (11): Caja (`finance_*`), Inventario (`inventory_*`), Modelo de datos, Notas de diseño, Núcleo (`core_*`), Relaciones, Ventas (`sales_*`), Componentes (+3 more)

### Community 51 - "src/index.ts"
Cohesion: 0.26
Nodes (7): createAuthGuard(), Storage, createApp(), origins, createHistoryRoutes(), createInventoryRoutes(), createSalesRoutes()

### Community 52 - "email-service.ts"
Cohesion: 0.29
Nodes (6): EmailMessage, EmailService, escapeHtml(), MailEnvelope, MailTransport, renderBasicTemplate()

### Community 54 - "api.test.ts"
Cohesion: 0.31
Nodes (9): insertTestUserWithPassword(), bearer(), fakeStorage, jsonRequest(), memoryCache, objects, protectedGet(), protectedJson() (+1 more)

### Community 55 - "sales.service.ts"
Cohesion: 0.25
Nodes (5): SaleInput, SaleItem, SalePayment, salesService, Transaction

### Community 56 - "Inventory — Inventario"
Cohesion: 0.25
Nodes (8): `DELETE /inventory/:id`, `GET /inventory`, `GET /inventory/origins`, Inventory — Inventario, `POST /inventory`, `POST /inventory/adjust-stock`, `POST /inventory/upload-image`, `PUT /inventory/:id`

### Community 57 - "finance.service.ts"
Cohesion: 0.29
Nodes (3): financeService, ReconciliationInput, Transaction

### Community 58 - "Auth — Autenticación"
Cohesion: 0.29
Nodes (7): Auth — Autenticación, `GET /auth/generate-password`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, `POST /auth/register`, `POST /auth/verify-token`

### Community 59 - "Finance — Caja y Finanzas"
Cohesion: 0.29
Nodes (7): Finance — Caja y Finanzas, `GET /finance/sessions`, `GET /finance/sessions/active?userId=:userId`, `PATCH /finance/sessions/:id/close`, `POST /finance/reconciliations`, `POST /finance/sessions`, `POST /finance/sessions/:id/transactions`

### Community 60 - "inventory.service.ts"
Cohesion: 0.33
Nodes (5): inventoryService, ProductInput, ProductUpdate, StockInput, VariantInput

### Community 61 - "Modelos de Datos"
Cohesion: 0.33
Nodes (6): Modelos de Datos, Orden de Venta (`sales_orders`), Producto (`inventory_products`), Sesión de Caja (`finance_cash_sessions`), Usuario (`core_users`), Variante de Producto (`inventory_product_variants`)

### Community 62 - "Users — Gestión de Usuarios"
Cohesion: 0.40
Nodes (5): `DELETE /users/:id`, `GET /users`, `POST /users`, `PUT /users/:id`, Users — Gestión de Usuarios

### Community 63 - "createPool"
Cohesion: 0.67
Nodes (3): createPool(), main(), migrationsFolder

## Knowledge Gaps
- **373 isolated node(s):** `"core_users"`, `"inventory_categories"`, `"inventory_origins"`, `"sales_payment_methods"`, `name` (+368 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 415 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Curvystyle API — Documentación` connect `Curvystyle API — Documentación` to `referencia.md`, `Módulos`, `Modelos de Datos`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Why does `Módulos` connect `Módulos` to `Curvystyle API — Documentación`, `Inventory — Inventario`, `Auth — Autenticación`, `Finance — Caja y Finanzas`, `Users — Gestión de Usuarios`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Why does `Despliegue del Backend — CurvyStyle API` connect `Despliegue del Backend — CurvyStyle API` to `referencia.md`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **What connects `"core_users"`, `"inventory_categories"`, `"inventory_origins"` to the rest of the system?**
  _373 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07403846153846154 - nodes in this community are weakly interconnected._
- **Should `schema.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Should `scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.05555555555555555 - nodes in this community are weakly interconnected._