---
sidebar_position: 1
title: "0001 · Bun, Elysia y PostgreSQL en una VPS"
---

# ADR 0001 — Bun, Elysia y PostgreSQL en una VPS

**Estado:** aceptada (octubre de 2026) · **Sustituye a:** la API sobre Cloudflare Workers con Hono y D1

## Contexto

La API nació sobre Cloudflare Workers con Hono y D1 (SQLite). Funcionó para empezar, pero:

- D1 no ofrece transacciones interactivas (solo lotes de sentencias), y una venta debe leer, descontar stock y registrar pagos de forma atómica.
- Los Workers no encajan con conexiones persistentes ni con un pool de conexiones a Redis y Postgres, necesarios para sesiones con caché y límite de intentos.
- Las sedes (ver [ADR 0004](0004-multisede.md)) requieren restricciones y consultas que SQLite resuelve peor.
- Ya se dispone de una **VPS** con Dokploy para desplegar todos los servicios.

## Decisión

- **Servidor:** Bun con **Elysia**, siguiendo el patrón de otro proyecto del equipo (`corall-app`).
- **Base de datos:** **PostgreSQL**, con Drizzle ORM sobre el cliente `SQL` de Bun y un pool configurable (`DB_MAX_POOL_SIZE`).
- **Caché:** **Redis**, con el cliente nativo de Bun.
- **Despliegue:** contenedor Docker en la VPS (Dokploy), con la configuración en variables de entorno.
- **Tests:** `bun:test` contra una base real y aislada (un esquema por ejecución), sin simuladores de la base de datos.

## Consecuencias

- **A favor:** transacciones reales, restricciones (`CHECK`, índices parciales), un solo runtime para todo el repositorio y un entorno de pruebas fiel al de producción.
- **En contra:** hay que operar Postgres y Redis (backups, actualizaciones, red), cosa que Cloudflare resolvía solo.
