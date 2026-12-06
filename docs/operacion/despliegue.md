---
sidebar_position: 1
title: Despliegue del backend
---

# Despliegue del Backend — CurvyStyle API

API REST sobre Bun con Elysia, PostgreSQL, Redis y Cloudflare R2.

## Variables de entorno

| Variable | Defecto | Requerida en Prod | Descripción |
|---|---|---|---|
| `PORT` | `3000` | ✓ | Puerto donde escucha el servidor |
| `TEAM_NAME` | `CurvyStyle` | | Nombre del equipo/empresa |
| `TZ` | `America/Lima` | ✓ | Zona horaria (ej. `America/New_York`) |
| `DOMAIN_FRONTEND` | | ✓ | URL del frontend para CORS |
| `JWT_SECRET` | | ✓ | Secreto para firmar/verificar JWT (32+ caracteres aleatorios) |
| `JWT_ACCESS_EXPIRE_IN` | `900` | | Expiración del access token (segundos, defecto 15 min) |
| `JWT_REFRESH_EXPIRE_IN` | `604800` | | Expiración del refresh token (segundos, defecto 7 días) |
| `SESSION_RETENTION_DAYS` | `30` | | Días de retención de sesiones en la BD |
| `DB_HOST` | `localhost` | ✓ | Host/IP de PostgreSQL |
| `DB_PORT` | `5432` | ✓ | Puerto de PostgreSQL |
| `DB_NAME` | `curvystyle` | ✓ | Nombre de la base de datos |
| `DB_USER` | | ✓ | Usuario PostgreSQL |
| `DB_PASSWORD` | | ✓ | Contraseña PostgreSQL |
| `DB_MAX_POOL_SIZE` | `10` | | Tamaño máximo del pool de conexiones |
| `EMAIL_HOST` | | | Host SMTP para emails (si se habilita) |
| `EMAIL_PORT` | `587` | | Puerto SMTP |
| `EMAIL_SECURE` | `false` | | `true` para TLS, `false` para STARTTLS |
| `EMAIL_USER` | | | Usuario SMTP |
| `EMAIL_PASSWORD` | | | Contraseña SMTP |
| `R2_ENDPOINT` | | ✓ | Endpoint S3 de Cloudflare R2 |
| `R2_ACCESS_KEY_ID` | | ✓ | Clave de acceso de R2 |
| `R2_SECRET_ACCESS_KEY` | | ✓ | Clave secreta de R2 |
| `R2_BUCKET` | | ✓ | Nombre del bucket de R2 |
| `R2_URL_EXPIRES_IN` | `3600` | | Expiración de URLs presignadas (segundos) |
| `REDIS_URL` | `redis://localhost:6379` | | URL de conexión a Redis (opcional para correctness, requerido para rate limit) |

## Setup Local

### 1. Dependencias

```bash
# En la raíz del monorepo
bun install
```

### 2. Variables de entorno

```bash
cp apps/api/.env.example apps/api/.env
# Edita apps/api/.env con tus valores
```

Mínimas para desarrollo local:
```env
JWT_SECRET=dev-secret-key-min-32-chars-long-please-1234567890
DB_HOST=localhost
DB_PORT=5432
DB_NAME=curvystyle
DB_USER=curvystyle
DB_PASSWORD=curvystyle
R2_ENDPOINT=http://localhost:9000
R2_ACCESS_KEY_ID=minioadmin
R2_SECRET_ACCESS_KEY=minioadmin
R2_BUCKET=curvystyle
REDIS_URL=redis://localhost:6379
DOMAIN_FRONTEND=http://localhost:5003
PORT=3000
TEAM_NAME=CurvyStyle
TZ=America/Lima
```

### 3. Servicios PostgreSQL y Redis

Usa `docker-compose.dev.yml` (en la raíz):

```bash
docker compose -f docker-compose.dev.yml up -d

# Verificar
docker compose -f docker-compose.dev.yml logs postgres redis
```

O instala PostgreSQL 18+ y Redis 8+ manualmente.

### 4. Base de datos

```bash
cd apps/api

# Crear esquema y tablas
bun run db:migrate

# Datos base (métodos de pago)
bun run db:seed

# Crear primer admin
bun run db:create-admin --email=admin@test.com --name="Administrador"
# O interactivo:
bun run db:create-admin
```

### 5. Levantar servidor

```bash
cd apps/api
bun run dev

# O desde la raíz con ambos (API + Web):
bun run dev
```

API en `http://localhost:3000`, Web en `http://localhost:5003`.

## Docker

### Build

```bash
# Desde la raíz
docker build -f Dockerfile -t curvystyle-api:latest .
```

La imagen:
- Instala dependencias con `bun install --frozen-lockfile` (development y production)
- Build de TypeScript
- Copia solo dependencias de producción a la etapa final
- Corre como usuario no-root (`bun`)
- Expone puerto 3000
- Health check: `GET /`
- Entrypoint: `bun src/server.ts`

### Run

```bash
docker run --rm \
  -p 3000:3000 \
  -e DB_HOST=host.docker.internal \
  -e DB_PORT=5432 \
  -e DB_NAME=curvystyle \
  -e DB_USER=curvystyle \
  -e DB_PASSWORD=curvystyle \
  -e REDIS_URL=redis://host.docker.internal:6379 \
  -e JWT_SECRET=your-secret-here \
  -e R2_ENDPOINT=https://your-r2-endpoint.r2.cloudflarestorage.com \
  -e R2_ACCESS_KEY_ID=your-key \
  -e R2_SECRET_ACCESS_KEY=your-secret \
  -e R2_BUCKET=your-bucket \
  -e DOMAIN_FRONTEND=https://curvystyle.example.com \
  curvystyle-api:latest
```

## Detrás de Traefik/Dokploy

Detrás de Traefik la API ve la IP del proxy. Para usar la IP real del cliente (límites de login, límite global y log de auditoría) define `TRUSTED_PROXIES` con la red de Docker donde corre Traefik, por ejemplo:

```
TRUSTED_PROXIES=172.16.0.0/12,10.0.0.0/8
```

La API solo lee `X-Forwarded-For` cuando la conexión viene de esas redes, y toma el último salto que no es un proxy, así que un cliente no puede inventarse la IP.

Límites que aplica la API (Redis; si Redis cae, siguen en memoria del proceso):

| Límite | Valor |
|---|---|
| Login por IP + correo | 10 intentos / 15 min |
| Login por IP (cualquier correo) | 30 intentos / 15 min |
| Refresh por IP + sesión | 10 / 15 min |
| Cualquier ruta por IP | `RATE_LIMIT_PER_MINUTE` (300/min) |
| Cuerpo de la petición | `MAX_BODY_BYTES` (5 MB) |

Conviene además un límite en Traefik, antes de que la petición llegue a la API. En Dokploy, en las labels del servicio:

```
traefik.http.middlewares.cs-ratelimit.ratelimit.average=20
traefik.http.middlewares.cs-ratelimit.ratelimit.burst=50
traefik.http.routers.<router-de-la-api>.middlewares=cs-ratelimit
```

La pruebas de carga (JMeter) se hacen contra `docker-compose.dev.yml`, nunca contra producción.

## Dokploy (VPS)

### Checklist de despliegue

- [ ] **Servicio de base de datos**: PostgreSQL 18+ con credenciales seguras
- [ ] **Servicio de cache**: Redis 8+ accesible desde la app (opcional para datos, requerido para rate limit)
- [ ] **Secretos**:
  - [ ] `JWT_SECRET` (32+ caracteres aleatorios; la API no arranca si es corto o el de ejemplo)
  - [ ] `DB_PASSWORD` (contraseña fuerte)
  - [ ] `R2_SECRET_ACCESS_KEY`
  - [ ] `EMAIL_PASSWORD` (si se usa)
- [ ] **Dominio y certificado**: HTTPS habilitado, CORS configurado
- [ ] **Variables de entorno**: Todas las requeridas en Prod definidas
- [ ] **Health check**: `GET /` debe devolver `200`
- [ ] **Migraciones**: `bun run db:migrate` corre antes de cada deploy
- [ ] **IP real**: `TRUSTED_PROXIES` con la red de Traefik
- [ ] **First admin**: `bun run db:create-admin` después del primer deploy

### Procedimiento en Dokploy

1. **Crear servicio de aplicación**:
   - Nombre: `curvystyle-api`
   - Imagen: `ghcr.io/...curvystyle-api:latest` (una vez que la imagen se construya en CI)
   - Puerto interno: `3000`
   - Puerto externo: configurar según dominio

2. **Configurar variables de entorno**:
   - Agregar todas las variables de la tabla de arriba
   - Secretos (en Dokploy): `JWT_SECRET`, `DB_PASSWORD`, `R2_SECRET_ACCESS_KEY`

3. **Health check**:
   - Path: `/`
   - Intervalo: `30s`
   - Timeout: `10s`
   - Healthy threshold: `3`

4. **Post-deploy hook** (opcional):
   ```bash
   bun run db:migrate
   bun run db:purge-sessions
   ```

5. **Dominio y SSL**:
   - Agregar dominio (ej. `api.curvystyle.example.com`)
   - HTTPS automático (Let's Encrypt)

## CI/CD

El workflow `.github/workflows/deploy.yml`:

**En PR y push:**
1. Setup Bun
2. Install dependencies
3. API lint
4. API tests (con servicios PostgreSQL)
5. TypeScript check
6. Web build

**Solo en push a main:**
7. Build Docker image
8. (TODO) Push a registry + webhook Dokploy

## Monitoreo

### Logs

```bash
# Desde el contenedor o app
docker logs -f <container>
# O en Dokploy: App → Logs

# Buscar errores
cat /var/log/curvystyle-api.log | grep ERROR
```

### Métricas

- Usar Dokploy Dashboard para CPU, memoria, red
- Configurar alertas en Dokploy o externa (ej. Sentry)

### Sesiones expiradas

Las sesiones expiradas y revocadas se quedan en PostgreSQL indefinidamente; una tarea purga (borra) las más viejas de `SESSION_RETENTION_DAYS` cada 24 horas, ejecutada automáticamente en `src/server.ts` al iniciar. Se puede forzar manualmente:

```bash
bun run db:purge-sessions
```

O después de cada deploy (configurar en post-deploy hook de Dokploy, como se muestra arriba).

### Redis y rate limit

**Si Redis NO está disponible:**
- Las sesiones siguen funcionando: se almacenan en PostgreSQL.
- El rate limit se skippea: se registra un log `[RateLimit] Redis no disponible; se omite el límite de login` y todos los intentos se permiten.
- **Recomendación**: en producción, mantener Redis levantado.

## Sitio de documentación

Esta documentación se publica como sitio estático (Docusaurus, workspace `apps/docs`) que sirve la carpeta `docs/`.

- **Build local**: `bun run build` en `apps/docs` genera `apps/docs/build`; `bun run serve` lo sirve en el puerto 3002.
- **Imagen Docker**: `docker build -f apps/docs/Dockerfile -t curvystyle-docs --build-arg DOCS_URL=https://docs.ejemplo.com .` desde la raíz del repo. Compila el sitio con Bun y lo sirve con Nginx en el puerto 80.

Checklist en Dokploy:

1. Crear una *Application* nueva desde el repositorio.
2. Build type `Dockerfile`, contexto de build en la raíz (`.`) y Dockerfile path `apps/docs/Dockerfile`.
3. Puerto del contenedor: `80`.
4. Variable `DOCS_URL` con la URL pública (como *build arg*, se incrusta en el HTML); `DOCS_BASE_URL` solo si no se sirve en la raíz.
5. Asignar el dominio y activar HTTPS.

## Troubleshooting

### Error: "no reachable server"

PostgreSQL o Redis no están accesibles. Verificar:
- Host/port correctos en env vars
- Firewall abierto
- Servicio corriendo: `docker ps`, `redis-cli ping`

### Error: "column "XXX" does not exist"

Migraciones no aplicadas. Correr:
```bash
bun run db:migrate
```

### Imagen Docker muy grande

Las dependencias de dev están incluidas. Verificar que el build multi-stage copie solo `prod` en la etapa final.

## Referencias

- [Referencia de la API](../api/referencia.md) — Endpoints
- [apps/api/README.md](https://github.com/FluidityCore/curvystyle/blob/main/apps/api/README.md) — Desarrollo
- [.github/workflows/deploy.yml](https://github.com/FluidityCore/curvystyle/blob/main/.github/workflows/deploy.yml) — CI/CD
