# CurvyStyle

Sistema POS (punto de venta) para CurvyStyle: inventario con variantes y stock, ventas con pagos divididos, caja, historial de movimientos y gestión de personal.

Monorepo con [Bun](https://bun.sh) y [Turborepo](https://turbo.build).

## Estructura

```text
apps/
├── api/        # Backend — Hono + Cloudflare Workers + D1 + R2        → apps/api/README.md
├── web/        # Frontend web — React + Vite + Ant Design             → apps/web/README.md
└── mobile/     # App móvil — tecnología por definir (sin código aún)  → apps/mobile/README.md
docs/           # Documentación compartida (API y despliegue)
```

`apps/mobile` no forma parte de los workspaces hasta que se elija su tecnología.

## Stack

| Componente | Tecnología |
|---|---|
| **API** | Hono 4, Cloudflare Workers, D1 (SQLite), R2, Drizzle ORM |
| **Web** | React 18, Vite 5, Ant Design 6, react-router 7, TypeScript |
| **Auth** | JWT (`jose`), roles `admin` y `seller` |
| **Tooling** | Bun, Turborepo, Vitest, Prettier |

## Puesta en marcha

```bash
# 1. Dependencias
bun install

# 2. Variables de entorno (una por servicio)
cp apps/api/.env.example apps/api/.env   # y define JWT_SECRET
cp apps/web/.env.example apps/web/.env

# 3. Base de datos local
bun run db:migrate:local
bun run db:seed:local

# 4. Levantar todo (API :3000 + Web :5003)
bun run dev
```

La semilla solo crea los métodos de pago, no hay usuarios. Para crear el primer admin local consulta [apps/api/README.md](apps/api/README.md#primer-usuario-administrador).

## Scripts de la raíz

| Comando | Descripción |
|---|---|
| `bun run dev` | API + Web con la TUI de Turbo (limpia los procesos al salir) |
| `bun run dev:api` | Solo la API |
| `bun run build` | Build de todos los workspaces |
| `bun run test` | Tests (actualmente solo la API) |
| `bun run lint` | Lint de los workspaces que lo definen |
| `bun run deploy:api` | Despliega el Worker (corre los tests antes) |
| `bun run db:migrate:local` / `db:migrate:prod` | Aplica migraciones a D1 |
| `bun run db:seed:local` | Siembra datos base en D1 local |

## Flujo de trabajo en equipo

- Instrucciones para agentes de código: [AGENTS.md](AGENTS.md) (`CLAUDE.md` lo importa).
- Los cambios de código siguen el flujo de coordinación descrito en `.agents/skills/delegate-coding`.
- El repo incluye un grafo de conocimiento en `graphify-out/`. Cada colaborador debe ejecutar una vez `pip install graphifyy` y `graphify hook install`.
- CI (`.github/workflows/deploy.yml`): lint y tests de la API en PR y push; despliegue a Cloudflare Workers solo en push a `main`.

## Documentación

- [docs/api.md](docs/api.md) — Referencia de endpoints
- [docs/backend-cloudflare-deployment.md](docs/backend-cloudflare-deployment.md) — Guía de despliegue
