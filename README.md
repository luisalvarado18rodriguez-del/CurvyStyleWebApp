# CurvyStyle — Monorepo

Sistema POS para CurvyStyle.

## Estructura

```text
apps/
├── api/          # Backend — Hono + Cloudflare Workers + D1 + R2
└── web/          # Frontend web — React + Vite + Ant Design
docs/             # Documentación compartida
```

## Stack

| Componente | Tecnología |
|---|---|
| **API** | Hono 4.x, Cloudflare Workers, D1, R2, Drizzle ORM |
| **Web** | React 18, Vite 5, Ant Design, TypeScript |
| **Auth** | JWT via `jose` |

## Desarrollo

```bash
# Instalar dependencias
bun install

# Levantar API (3000) y Web (5003, proxy /api -> API)
bun run dev

# Solo API
bun run dev:api
```

## Base de datos

```bash
npm run db:migrate:local    # Aplicar migraciones D1
npm run db:seed:local       # Sembrar datos de prueba
```

## Documentación

- [docs/api.md](docs/api.md) — Endpoints del API
- [docs/backend-cloudflare-deployment.md](docs/backend-cloudflare-deployment.md) — Guía de despliegue
