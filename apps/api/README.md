# cs-api

Backend de CurvyStyle: API REST sobre Cloudflare Workers con Hono, base de datos D1 (SQLite) vía Drizzle ORM e imágenes en R2.

## Desarrollo

Desde la raíz del monorepo (o `cd apps/api`):

```bash
bun run dev:api              # wrangler dev en http://localhost:3000
bun run test:run             # Vitest en el pool de workerd
bunx vitest run src/__tests__/integration/auth.test.ts   # un solo archivo
bunx vitest run -t "register"                            # un test por nombre
bun run lint                 # prettier --check (lo corre CI)
bun run format               # prettier --write
```

## Variables de entorno

`apps/api/.env` (ignorado por git; copia `.env.example`):

| Variable | Uso |
|---|---|
| `JWT_SECRET` | Firma de los JWT. En producción: `bunx wrangler secret put JWT_SECRET` |

No crees `apps/api/.dev.vars`: Wrangler lo prefiere sobre `.env`.

## Estructura

```text
src/
├── index.ts          # Monta controladores y aplica el middleware de auth por ruta
├── core/             # jwt, password (PBKDF2), auth-middleware
├── db/               # schema.ts (Drizzle) y createDb
├── modules/          # core · inventory · sales · finance · history
│   └── <modulo>/     #   *.controller.ts (rutas) + *.service.ts (consultas)
└── __tests__/        # core, services, integration y helpers
migrations/           # SQL por dominio (0000_core … 0003_finance) + seed.sql
```

## Autenticación y permisos

| Rutas | Acceso |
|---|---|
| `/auth/login`, `/auth/verify-token`, `/files/*`, `/` | Públicas |
| `/inventory`, `/sales`, `/finance`, `/history` | Cualquier usuario con JWT válido |
| `/users`, `/auth/register`, `/auth/generate-password` | Solo `admin` |

Toda ruta nueva debe registrarse en `src/index.ts` con su middleware, o quedará pública.

## Base de datos

```bash
bun run db:generate          # genera una migración desde schema.ts (drizzle-kit)
bun run db:migrate:local     # aplica migraciones a D1 local
bun run db:migrate:prod      # aplica migraciones a D1 remoto
bun run db:seed:local        # métodos de pago base
```

Las migraciones están divididas por dominio y ordenadas por dependencias. Al añadir una, súmala también a `applySchema` y `clearData` en `src/__tests__/helpers/db.ts`.

### Primer usuario administrador

La semilla no crea usuarios y `POST /auth/register` exige un admin, así que el primero hay que insertarlo directamente en D1 local con la contraseña hasheada por `src/core/password.ts` (por ejemplo con `wrangler d1 execute curvystyle --local --command "INSERT INTO core_users ..."`). Después los demás se crean desde la pantalla de Usuarios de la web.

## Despliegue

Lo hace el workflow `.github/workflows/deploy.yml` en cada push a `main` (necesita los secrets `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`). Más detalle en [../../docs/backend-cloudflare-deployment.md](../../docs/backend-cloudflare-deployment.md). Referencia de endpoints: [../../docs/api.md](../../docs/api.md).
