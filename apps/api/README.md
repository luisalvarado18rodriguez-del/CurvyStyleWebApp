# cs-api

Backend de CurvyStyle: API REST sobre Bun con Elysia, PostgreSQL vía Drizzle ORM, Redis para sesiones e imágenes en Cloudflare R2 (S3 API).

## Desarrollo

Desde la raíz del monorepo (o `cd apps/api`):

```bash
bun run dev                  # Bun con watch en http://localhost:3000
bun run test                 # bun:test
bun run build                # TypeScript check
bun run lint                 # prettier --check
bun run format               # prettier --write
bun run db:migrate           # Drizzle migrations en PostgreSQL
bun run db:seed              # Datos base
bun run db:create-admin      # Crear usuario administrador
bun run db:purge-sessions    # Limpiar sesiones expiradas
```

## Variables de entorno

`apps/api/.env` (ignorado por git; copia `.env.example`):

| Variable | Defecto | Descripción |
|---|---|---|
| `PORT` | `3000` | Puerto del servidor |
| `TEAM_NAME` | `CurvyStyle` | Nombre del equipo |
| `TZ` | `America/Lima` | Zona horaria |
| `DOMAIN_FRONTEND` | | URL del frontend |
| `JWT_SECRET` | | Secreto para firmar JWT |
| `JWT_ACCESS_EXPIRE_IN` | `900` | Expiración del token (segundos) |
| `JWT_REFRESH_EXPIRE_IN` | `604800` | Expiración del refresh token (segundos) |
| `SESSION_RETENTION_DAYS` | `30` | Días de retención de sesiones |
| `DB_HOST` | `localhost` | Host de PostgreSQL |
| `DB_PORT` | `5432` | Puerto de PostgreSQL |
| `DB_NAME` | `curvystyle` | Nombre de base de datos |
| `DB_USER` | | Usuario PostgreSQL |
| `DB_PASSWORD` | | Contraseña PostgreSQL |
| `DB_MAX_POOL_SIZE` | `10` | Tamaño máximo del pool |
| `EMAIL_HOST` | | Host SMTP |
| `EMAIL_PORT` | `587` | Puerto SMTP |
| `EMAIL_SECURE` | `false` | Usar TLS |
| `EMAIL_USER` | | Usuario SMTP |
| `EMAIL_PASSWORD` | | Contraseña SMTP |
| `R2_ENDPOINT` | | Endpoint S3 de R2 |
| `R2_ACCESS_KEY_ID` | | Clave de acceso R2 |
| `R2_SECRET_ACCESS_KEY` | | Clave secreta R2 |
| `R2_BUCKET` | | Bucket de R2 |
| `R2_URL_EXPIRES_IN` | `3600` | Expiración de URLs (segundos) |
| `REDIS_URL` | `redis://localhost:6379` | Conexión a Redis |

## Estructura

```text
src/
├── index.ts          # Aplicación Elysia: monta rutas y middleware
├── server.ts         # Inicia el servidor y gestiona sesiones
├── config.ts         # Configuración tipada desde variables de entorno
├── core/             # jwt, password (PBKDF2), auth-guard, session, redis, storage
├── db/               # connection.ts (PostgreSQL) y schema.ts (Drizzle)
├── modules/          # core · inventory · sales · finance · history
│   └── <modulo>/     #   *.routes.ts (Elysia routes) + *.service.ts (queries)
├── scripts/          # db-migrate, db-seed, db-purge-sessions, create-admin
└── __tests__/        # helpers/db.ts, integration tests con bun:test
migrations/           # SQL por dominio (0000_core … 0003_finance) + seed.sql
```

## Autenticación y permisos

| Rutas | Acceso |
|---|---|
| `/`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/files/*` | Públicas (excepto logout) |
| `/inventory`, `/sales`, `/finance`, `/history` | Cualquier usuario con JWT válido |
| `/users`, `/auth/register`, `/auth/generate-password` | Solo `admin` |

Toda ruta nueva debe registrarse en `src/index.ts` con su guard (`createAuthGuard`), o quedará pública.

## Base de datos

```bash
bun run db:generate          # Genera migración desde schema.ts (drizzle-kit)
bun run db:migrate           # Aplica migraciones a PostgreSQL
bun run db:seed              # Métodos de pago base
bun run db:purge-sessions    # Limpia sesiones expiradas
```

Las migraciones están divididas por dominio y ordenadas por dependencias. Al añadir una, súmala también a `applySchema` y `clearData` en `src/__tests__/helpers/db.ts`.

### Crear un usuario administrador

```bash
# Interactivo
bun run db:create-admin

# Con argumentos
bun run db:create-admin --email admin@test.com --name "Administrador"

# Con variable de entorno
ADMIN_PASSWORD="miPassword123" bun run db:create-admin --email admin@test.com --name "Administrador"
```

Después, los demás usuarios se crean desde la pantalla de Usuarios de la web (requieren admin).

## Testing

Los tests usan `bun:test` y corren en aislamiento: cada test consigue un schema PostgreSQL nuevo que se limpia después. No tocan la BD de producción.

```bash
bun test                      # Corre todos
bun test create-admin         # Solo tests cuyo nombre contiene "create-admin"
```

## Despliegue

Lo hace el workflow `.github/workflows/deploy.yml` en cada push a `main`: tests, type-check, build de imagen Docker. Más detalle en [../../docs/operacion/despliegue.md](../../docs/operacion/despliegue.md). Referencia de endpoints: [../../docs/api/referencia.md](../../docs/api/referencia.md).
