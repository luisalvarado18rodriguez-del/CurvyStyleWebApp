# Backend — Despliegue en Cloudflare Workers

## Resumen

Migración completa del backend de **Elysia + PostgreSQL local** a **Hono + Cloudflare D1 (SQLite)**, desplegado en Cloudflare Workers con almacenamiento de imágenes en R2.

**URL de producción:** `https://curvystyle-api.bertlas-u.workers.dev`

---

## Stack final

| Componente | Tecnología |
|---|---|
| Runtime | Cloudflare Workers (V8 isolates) |
| Framework | Hono 4.x |
| ORM | Drizzle ORM (`drizzle-orm/d1`) |
| Base de datos | Cloudflare D1 (SQLite) |
| Almacenamiento | Cloudflare R2 |
| Autenticación | JWT via `jose` (Web Crypto compatible) |
| Hash de contraseñas | PBKDF2 via Web Crypto API |
| Deploy tool | Wrangler 4 |

---

## Por qué se migró de Elysia a Hono

Elysia usa `new Function()` internamente para JIT (en `composeGeneralHandler` y `composeErrorHandler`). Cloudflare Workers bloquea permanentemente la ejecución de código generado en runtime — error `1101 EvalError: Code generation from strings disallowed`. Ni `[unsafe] eval = true` ni `unsafe_eval` como compatibility flag lo resuelven.

Hono es edge-native y no usa `new Function()`, por lo que es completamente compatible.

---

## Recursos de Cloudflare creados

| Recurso | Nombre | ID / Binding |
|---|---|---|
| Worker | `curvystyle-api` | — |
| D1 Database | `curvystyle` | `3289f2df-c34a-4e62-8087-97129fee5b21` |
| R2 Bucket | `curvystyle-images` | binding: `R2` |
| Secret | `JWT_SECRET` | configurado vía `wrangler secret put` |

---

## Configuración (`wrangler.toml`)

```toml
name = "curvystyle-api"
main = "src/index.ts"
compatibility_date = "2025-01-01"
compatibility_flags = ["nodejs_compat"]

[[d1_databases]]
binding = "DB"
database_name = "curvystyle"
database_id = "3289f2df-c34a-4e62-8087-97129fee5b21"

[[r2_buckets]]
binding = "R2"
bucket_name = "curvystyle-images"

[dev]
port = 3000
```

### Variables locales (`apps/api/.env`)

```
JWT_SECRET=curvystyle-secret-key-change-me-in-production
```

> **Nunca commitear `.env`** (copia `apps/api/.env.example`). En producción el secreto se gestiona con `bunx wrangler secret put JWT_SECRET`.

---

## Arquitectura del código

### Patrón de servicios

Todos los servicios reciben `db: DB` como primer parámetro (en lugar de usar un singleton global), ya que en Workers cada request necesita su propia instancia de DB construida a partir del binding `c.env.DB`.

```ts
// Correcto para Workers
export const myService = {
  getItems: async (db: DB) => { ... }
}

// Incorrecto — getDb() no existe en Workers
export const myService = {
  getItems: async () => {
    const db = getDb() // ❌
  }
}
```

### Patrón de controllers (Hono)

```ts
import { Hono } from 'hono'
import type { Bindings } from '../../types/env'
import { createDb } from '../../db/config'

export const myController = new Hono<{ Bindings: Bindings }>()

myController.get('/', async (c) => {
  const db = createDb(c.env.DB)   // DB creada por request
  return c.json(await myService.getItems(db))
})
```

### Autenticación (PBKDF2 en lugar de bcrypt)

`bcryptjs` usa APIs de Node.js no disponibles en Workers. Se reemplazó por PBKDF2 usando la Web Crypto API nativa:

```ts
// src/core/password.ts
export async function hashPassword(password: string): Promise<string>
export async function verifyPassword(password: string, stored: string): Promise<boolean>
```

Formato de hash almacenado: `<salt_base64>:<hash_base64>`

### JWT

Se usa `jose` (compatible con Web Crypto). El secreto se pasa explícitamente como parámetro:

```ts
const token = await generateToken(payload, c.env.JWT_SECRET)
const decoded = await validateToken(c.req.header('Authorization'), c.env.JWT_SECRET)
```

---

## Estructura de módulos

```
src/
├── index.ts                          # App Hono principal
├── types/env.ts                      # interface Bindings (DB, R2, JWT_SECRET)
├── db/
│   ├── config.ts                     # createDb(d1) → DB
│   └── schema.ts                     # Tablas D1 con prefijos (core_, inventory_, sales_, finance_)
├── core/
│   ├── jwt.ts                        # generateToken / validateToken (jose)
│   ├── password.ts                   # hashPassword / verifyPassword (PBKDF2)
│   └── segurity/password.ts          # generarContrasenaFacilDeDecir
└── modules/
    ├── core/
    │   ├── core.service.ts           # CRUD de usuarios
    │   ├── auth.controller.ts        # /auth/*
    │   └── user.controller.ts        # /users/*
    ├── inventory/
    │   ├── inventory.service.ts      # Productos, variantes, stock, orígenes
    │   └── inventory.controller.ts   # /inventory/*
    ├── sales/
    │   ├── sales.service.ts          # Métodos de pago, procesar venta
    │   └── sales.controller.ts       # /sales/*
    ├── finance/
    │   ├── finance.service.ts        # Sesiones de caja, transacciones, reconciliación
    │   └── finance.controller.ts     # /finance/*
    └── history/
        ├── history.service.ts        # Movimientos de stock
        └── history.controller.ts     # /history/*
```

---

## Base de datos (D1 / SQLite)

### Diferencias con PostgreSQL

| PostgreSQL | SQLite / D1 |
|---|---|
| Schemas (`core.users`) | Prefijos de tabla (`core_users`) |
| `SERIAL` / `BIGSERIAL` | `INTEGER PRIMARY KEY AUTOINCREMENT` |
| `BOOLEAN` | `INTEGER` (0/1) |
| `TIMESTAMPTZ` | `TEXT` (ISO 8601) |
| Stored procedures | Lógica inline en Drizzle |

### Migraciones

```bash
# Aplicar en producción (D1 remoto)
bunx wrangler d1 migrations apply curvystyle --remote

# Aplicar en local (desarrollo)
bunx wrangler d1 migrations apply curvystyle --local

# Ejecutar seed en producción
bunx wrangler d1 execute curvystyle --file=./migrations/seed.sql
```

Los archivos de migración están en `apps/backend/migrations/`.

---

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/` | Health check |
| GET | `/files/:key` | Servir imagen desde R2 |
| POST | `/auth/login` | Login, retorna JWT |
| POST | `/auth/register` | Crear usuario |
| POST | `/auth/verify-token` | Verificar y refrescar token |
| GET | `/auth/generate-password` | Generar contraseña aleatoria |
| GET | `/users` | Listar usuarios |
| POST | `/users` | Crear usuario (con hash de contraseña) |
| PUT | `/users/:id` | Actualizar usuario |
| DELETE | `/users/:id` | Eliminar usuario |
| GET | `/inventory` | Listar productos con variantes y stock |
| POST | `/inventory` | Crear producto con variantes |
| PUT | `/inventory/:id` | Actualizar producto |
| DELETE | `/inventory/:id` | Soft delete de producto |
| GET | `/inventory/origins` | Listar orígenes |
| POST | `/inventory/upload-image` | Subir imagen a R2 |
| POST | `/inventory/adjust-stock` | Ajuste manual de stock |
| GET | `/sales/payment-methods` | Métodos de pago activos |
| POST | `/sales` | Registrar venta (descuenta stock) |
| GET | `/finance/sessions` | Listar sesiones de caja |
| POST | `/finance/sessions` | Abrir sesión de caja |
| GET | `/finance/sessions/active` | Sesión activa de un usuario |
| PATCH | `/finance/sessions/:id/close` | Cerrar sesión de caja |
| POST | `/finance/sessions/:id/transactions` | Registrar ingreso/egreso |
| POST | `/finance/reconciliations` | Crear arqueo |
| GET | `/history/movements` | Últimos 500 movimientos de stock |

---

## Comandos de despliegue

```bash
cd apps/backend

# Instalar dependencias
bun install

# Desarrollo local
bun run dev

# Desplegar a producción
bun run deploy
# o: bunx wrangler deploy

# Configurar secreto en producción
bunx wrangler secret put JWT_SECRET
```

---

## Usuario admin inicial

Creado tras el primer despliegue:

| Campo | Valor |
|---|---|
| Email | `Fiorelaliz@gmail.com` |
| Rol | `admin` |
| ID | `1` |

> La contraseña se gestiona directamente con el usuario — no se documenta aquí.
