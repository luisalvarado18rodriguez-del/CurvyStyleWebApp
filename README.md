# CurvyStyle

Sistema POS (punto de venta) para CurvyStyle: inventario con variantes y stock, ventas con pagos divididos, caja, historial de movimientos y gestión de personal.

Monorepo con [Bun](https://bun.sh) y [Turborepo](https://turbo.build).

## Estructura

```text
apps/
├── api/        # Backend — Bun + Elysia + PostgreSQL + R2             → apps/api/README.md
├── web/        # Frontend web — React + Vite + Ant Design             → apps/web/README.md
├── docs/       # Sitio de documentación — Docusaurus (sirve la carpeta docs/ de la raíz)
└── mobile/     # App móvil — tecnología por definir (sin código aún)  → apps/mobile/README.md
docs/           # Contenido de la documentación (negocio, guías, arquitectura, API, operación)
docker/         # Configuración Docker para desarrollo
```

`apps/mobile` no forma parte de los workspaces hasta que se elija su tecnología.

## Stack

| Componente | Tecnología |
|---|---|
| **API** | Bun, Elysia, PostgreSQL, Redis, Cloudflare R2 (S3 API), Drizzle ORM |
| **Web** | React 18, Vite 5, Ant Design 6, react-router 7, TypeScript |
| **Auth** | JWT (`jose`), sesiones de servidor, roles `admin` y `seller` |
| **Tooling** | Bun, Turborepo, Prettier, bun:test |

## Puesta en marcha

```bash
# 1. Dependencias
bun install

# 2. Variables de entorno (una por servicio)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# 3. Levantar servicios PostgreSQL y Redis (optativo si los tienes localmente)
docker compose -f docker-compose.dev.yml up -d

# 4. Base de datos local
bun run db:migrate
bun run db:seed

# 5. Levantar todo (API :3000 + Web :5003)
bun run dev
```

La semilla solo crea los métodos de pago, no hay usuarios. Para crear el primer admin local: `bun run db:create-admin --email=admin@test.com --name="Administrador"` (o consulta [apps/api/README.md](apps/api/README.md#crear-un-usuario-administrador)).

## Scripts de la raíz

| Comando | Descripción |
|---|---|
| `bun run dev` | API + Web con la TUI de Turbo (sin el sitio de docs) |
| `bun run dev:api` | Solo la API |
| `bun run dev:docs` | Sitio de documentación en http://localhost:3002 |
| `bun run build` | Build de todos los workspaces |
| `bun run test` | Tests (actualmente solo la API) |
| `bun run lint` | Lint de los workspaces que lo definen |
| `bun run db:migrate` | Aplica migraciones a PostgreSQL |
| `bun run db:seed` | Siembra datos base en PostgreSQL |
| `bun run db:create-admin` | Crea un usuario administrador |
| `bun run db:purge-sessions` | Limpia sesiones expiradas |

## Flujo de trabajo en equipo

- Instrucciones para agentes de código: [AGENTS.md](AGENTS.md) (`CLAUDE.md` lo importa).
- Los cambios de código siguen el flujo de coordinación descrito en `.agents/skills/delegate-coding`.
- El grafo de conocimiento (`graphify-out/`) se genera en cada máquina y no se versiona. Cada colaborador ejecuta una vez `pip install graphifyy`, `graphify hook install` y `graphify update .`.
- CI (`.github/workflows/deploy.yml`): lint y tests de la API en PR y push; construcción de imagen Docker en push a `main`.

## Documentación

- Sitio de documentación: `bun run dev:docs` → http://localhost:3002 (el contenido vive en `docs/`)
- [docs/api/referencia.md](docs/api/referencia.md) — Referencia de endpoints
- [docs/operacion/despliegue.md](docs/operacion/despliegue.md) — Guía de despliegue
