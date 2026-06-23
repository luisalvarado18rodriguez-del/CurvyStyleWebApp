# CurvyStyle — Monorepo

Sistema POS para CurvyStyle.

## Estructura

```text
apps/
├── api/          # Backend — Hono + Cloudflare Workers + D1 + R2
├── web/          # Frontend web — React + Vite + Ant Design
└── app/          # App móvil/escritorio — Flutter (Android + Windows)
docs/             # Documentación compartida
```

## Stack

| Componente | Tecnología |
|---|---|
| **API** | Hono 4.x, Cloudflare Workers, D1, R2, Drizzle ORM |
| **Web** | React 18, Vite 5, Ant Design, TypeScript |
| **App** | Flutter 3.x, Dart (Android + Windows) |
| **Auth** | JWT via `jose` |

## Desarrollo

```bash
# Instalar dependencias (API + Web)
npm install

# Levantar API (puerto 8787)
npm run dev:api

# Levantar Web (puerto 5003, proxy a API)
npm run dev:web

# Levantar ambos
npm run dev

# App Flutter
cd apps/app && flutter run
```

## Base de datos

```bash
npm run db:migrate:local    # Aplicar migraciones D1
npm run db:seed:local       # Sembrar datos de prueba
```

## Documentación

- [docs/api.md](docs/api.md) — Endpoints del API
- [docs/backend-cloudflare-deployment.md](docs/backend-cloudflare-deployment.md) — Guía de despliegue
