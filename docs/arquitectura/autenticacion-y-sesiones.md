---
sidebar_position: 3
title: Autenticación y sesiones
---

# Autenticación y sesiones

## Resumen

El usuario inicia sesión con correo y contraseña y recibe dos tokens:

| Token | Formato | Vida | Dónde se valida |
|---|---|---|---|
| **Access token** | JWT firmado HS256 con `{ id, email, fullName, role, sid }` | `JWT_ACCESS_EXPIRE_IN` (15 min por defecto) | En cada petición, además de comprobar que su sesión sigue activa |
| **Refresh token** | Secreto aleatorio opaco con la forma `sesión.secreto` | `JWT_REFRESH_EXPIRE_IN` (7 días, se renueva con cada refresh) | Solo en `POST /auth/refresh`; en la base de datos se guarda **su hash**, nunca el secreto |

Cada inicio de sesión crea una fila en `core_sessions` (dispositivo, IP, fechas). El `sid` del access token apunta a esa fila.

## Flujos

**Login.** Valida credenciales, crea la sesión y devuelve usuario, access token, refresh token y `expiresIn` (segundos). El error de credenciales es siempre el mismo (`Credenciales inválidas`), exista o no el correo, y se hace el mismo trabajo de hash en ambos casos para no filtrar información por tiempos.

**Petición autenticada.** El guard verifica la firma y la expiración del JWT, exige que tenga `sid` y comprueba que la sesión esté activa: primero en Redis (con una vida máxima igual a la del access token) y, si Redis no responde o no lo sabe, en PostgreSQL.

**Refresh.** El cliente envía su refresh token; el servidor comprueba el hash en tiempo constante, **rota** el secreto (el anterior deja de valer) y devuelve un par nuevo. Si llega un secreto ya rotado se interpreta como **robo o reutilización** y se **revoca toda la sesión**.

**Logout.** Revoca la sesión actual; el access token deja de funcionar en segundos, no al expirar.

## Revocación

Se revocan las sesiones de un usuario cuando se **desactiva**, se **elimina** o se le **cambia la contraseña** (en este último caso, las demás sesiones). Las filas expiradas o revocadas se conservan `SESSION_RETENTION_DAYS` días y una tarea diaria las purga (también disponible con `bun run db:purge-sessions`).

## Límite de intentos

Login y refresh admiten 10 intentos por ventana de 15 minutos (por IP y correo en login; por sesión en refresh). Al superarlo la API responde `429` con `Retry-After`. Usa Redis; si no está disponible, el límite se **omite con un aviso en el log** (falla abierto) y el resto sigue funcionando.

:::caution Detrás de un proxy
Con Traefik/Dokploy la API ve la IP del proxy, no la del cliente, así que en la práctica el límite es por correo. Confiar en `X-Forwarded-For` queda como mejora futura.
:::

## Cliente web

`apps/web/src/lib/auth.ts` guarda ambos tokens, añade el access token a cada petición y, ante un `401`, intenta **un solo refresh a la vez** y repite la petición una vez. Si el refresh falla, limpia los tokens y envía al login. Hacerlo de a uno es necesario: dos refresh simultáneos con el mismo token se verían como reutilización y cerrarían la sesión.

## Permisos

| Rutas | Acceso |
|---|---|
| `/`, `/auth/login`, `/auth/refresh`, `/files/*` | Públicas |
| `/auth/verify-token` | Sin guard: comprueba por sí misma el token que recibe |
| `/auth/logout`, `/inventory`, `/sales`, `/finance`, `/history` | Cualquier sesión válida |
| `/users`, `/auth/register`, `/auth/generate-password` | Solo `admin` |

Toda ruta nueva debe declarar su permiso en el módulo, o quedará pública.
