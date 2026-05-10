# CurvyStyle API — Backend

API REST general para el sistema CurvyStyle POS, diseñada para conectar con clientes de PC y aplicaciones móviles.

## 🚀 Stack Tecnológico

| Componente | Tecnología |
|---|---|
| **Runtime** | [Cloudflare Workers](https://workers.cloudflare.com/) |
| **Framework** | [Hono 4.x](https://hono.dev/) |
| **ORM** | [Drizzle ORM](https://orm.drizzle.team/) |
| **Base de datos** | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite) |
| **Almacenamiento** | [Cloudflare R2](https://developers.cloudflare.com/r2/) (Imágenes) |
| **Autenticación** | JWT via `jose` |

## 📦 Estructura del Proyecto

```text
src/
├── index.ts                          # App Hono principal
├── types/env.ts                      # interface Bindings (DB, R2, JWT_SECRET)
├── db/
│   ├── config.ts                     # Configuración de Drizzle
│   └── schema.ts                     # Esquema de tablas D1
├── core/                             # JWT, Password hashing (PBKDF2)
└── modules/                          # Lógica de negocio (Inventory, Sales, etc.)
```

## 🛠️ Comandos de Desarrollo

```bash
# Instalar dependencias
bun install

# Desarrollo local (Wrangler)
bun run dev

# Desplegar a producción
bun run deploy

# Aplicar migraciones localmente
bun run db:migrate:local

# Sembrar datos (seed) localmente
bun run db:seed:local
```

## 📡 API Endpoints

Consulta la documentación detallada en [docs/api.md](docs/api.md).

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/login` | Login, retorna JWT |
| GET | `/inventory` | Listar productos y stock |
| POST | `/sales` | Registrar venta |
| POST | `/finance/sessions` | Abrir sesión de caja |

## 📖 Documentación Interna

- `docs/api.md` — Documentación completa de endpoints.
- `docs/backend-cloudflare-deployment.md` — Guía de despliegue y arquitectura.
- `docs/archive/` — Historial de esquemas y requerimientos previos.
