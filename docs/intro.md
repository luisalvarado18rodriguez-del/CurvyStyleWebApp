---
slug: /
sidebar_position: 1
title: Introducción
---

# CurvyStyle POS

CurvyStyle es el sistema de punto de venta (POS) de la tienda: controla el **inventario por variantes** (talla y color), registra las **ventas con pagos divididos**, gestiona la **caja** con su arqueo y deja un **historial de movimientos** auditable. Hoy la tienda opera en **dos sedes**, y el sistema se está adaptando para reflejarlo (ver [Sedes](negocio/sedes.md)).

El objetivo del negocio no ha cambiado: vender más rápido, saber siempre cuánto stock hay y cuadrar la caja cada día sin errores. Lo que cambió es el contexto en el que se pidió el sistema, y por eso esta documentación se reorganizó desde cero.

## Cómo está organizada

| Sección | Para quién | Qué encuentras |
|---|---|---|
| [Negocio y requisitos](negocio/vision.md) | Dueños, administración, producto | Qué resuelve el sistema, las sedes, los procesos y las reglas de negocio |
| [Guías por rol](guias/vendedor.md) | Vendedores y administradores | Cómo hacer cada tarea del día a día |
| [Arquitectura y decisiones](arquitectura/vision-general.md) | Equipo técnico | Stack, modelo de datos, autenticación y registro de decisiones (ADR) |
| [API](api/referencia.md) | Quien integre o mantenga el backend | Referencia de endpoints |
| [Operación](operacion/despliegue.md) | Quien despliegue o mantenga el servicio | Variables de entorno, Docker, migraciones y Dokploy |

## Estado del producto

- **Implementado:** login con sesiones, usuarios (admin), inventario con variantes e imágenes, venta con pagos divididos, historial de movimientos y API de caja (apertura, ingresos y egresos, cierre y arqueo).
- **En construcción:** la pantalla de Caja de la web (la API ya existe) y el dashboard con datos reales (hoy muestra datos de ejemplo).
- **Por implementar:** todo lo relativo a las dos sedes. Está especificado en [Sedes](negocio/sedes.md) y diseñado en [Plan técnico multi-sede](arquitectura/plan-multisede.md).
- **Por decidir:** la aplicación móvil (no tiene tecnología elegida).
