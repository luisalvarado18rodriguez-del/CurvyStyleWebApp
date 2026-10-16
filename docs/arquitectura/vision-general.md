---
sidebar_position: 1
title: Visión general
---

# Visión general de la arquitectura

```text
                  ┌────────────┐        HTTPS / JSON        ┌────────────────────────┐
  Navegador ───▶  │  apps/web  │ ─────────────────────────▶ │       apps/api         │
  (vendedor,      │ React +    │   Bearer access token      │  Bun + Elysia          │
   admin)         │ Ant Design │ ◀───────────────────────── │                        │
                  └────────────┘                            │  módulos: core,        │
                                                            │  inventory, sales,     │
  App móvil (por definir) ─────────────────────────────────▶│  finance, history      │
                                                            └───┬──────┬──────┬──────┘
                                                                │      │      │
                                                     PostgreSQL ▼      ▼ Redis ▼ Cloudflare R2
                                                     (datos y        (caché de   (imágenes de
                                                      sesiones)       sesiones y   productos,
                                                                      límite de    API S3)
                                                                      intentos)
```

## Componentes

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| **Web** (`apps/web`) | React 18, Vite 5, Ant Design 6, TypeScript | Interfaz para vendedores y administradores |
| **API** (`apps/api`) | Bun, Elysia, Drizzle ORM | Reglas de negocio, autenticación y acceso a datos |
| **Base de datos** | PostgreSQL 18 | Fuente de verdad: datos del negocio y sesiones |
| **Caché** | Redis 8 | Acelera la comprobación de sesión y limita intentos de login; **opcional para la corrección** |
| **Archivos** | Cloudflare R2 (API S3) | Imágenes de productos |
| **Móvil** (`apps/mobile`) | Por definir | Sin código todavía |

## Estructura de la API

Cada dominio es un módulo con el mismo patrón:

- `*.routes.ts` define las rutas Elysia y sus permisos (qué rutas son públicas, para cualquier sesión o solo de administrador).
- `*.service.ts` contiene las consultas con Drizzle. Recibe la base de datos como argumento, de modo que los tests pueden inyectar una aislada.

Módulos: `core` (usuarios y autenticación), `inventory`, `sales`, `finance` y `history`.

Piezas transversales en `src/core`: `jwt`, `password` (PBKDF2), `auth.guard`, `session`, `rate-limit`, y los clientes de `redis`, `storage` (R2) y `email`. La configuración sale de variables de entorno, leídas en un único archivo (`src/config.ts`).

## Principios

1. **El servidor decide.** La web solo presenta y valida por comodidad; las reglas y los permisos viven en la API.
2. **Postgres es la verdad.** Redis nunca guarda algo que no esté ya en la base de datos; si Redis cae, el sistema sigue funcionando.
3. **Operaciones atómicas.** Lo que debe ocurrir junto (una venta con sus pagos y su descuento de stock) va en una transacción.
4. **Todo es trazable.** Los movimientos de stock y de caja guardan usuario y fecha.
5. **Un `.env` por servicio** y ningún secreto en el repositorio.

Los detalles están en [Modelo de datos](modelo-de-datos.md), [Autenticación y sesiones](autenticacion-y-sesiones.md) y las [Decisiones](decisiones/0001-bun-elysia-postgres.md).
