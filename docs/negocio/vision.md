---
sidebar_position: 1
title: Visión del negocio
---

# Visión del negocio

## Qué problema resuelve

La tienda vende productos que existen en varias variantes (talla, color) y cobra de varias formas el mismo día. Sin un sistema, tres cosas se vuelven difíciles: saber cuánto stock queda de cada variante, cuadrar la caja al cierre y entender qué pasó con un producto o una venta semanas después.

CurvyStyle POS resuelve esas tres cosas con un único registro:

1. **Inventario fiable.** Cada venta descuenta el stock de la variante exacta que salió, y cada ajuste manual queda con su motivo y su autor.
2. **Caja que cuadra.** Cada turno abre con un saldo inicial, acumula ingresos y egresos, y cierra comparando lo esperado con lo contado.
3. **Trazabilidad.** Todo movimiento de stock y de dinero queda registrado con fecha y usuario, y se puede consultar en el historial.

## Qué no cambió

El objetivo es el mismo desde el inicio: vender rápido, tener el stock real y cerrar la caja sin diferencias.

## Qué sí cambió

- **La tienda ahora tiene dos sedes.** El sistema nació pensado para un solo local; las sedes cambian cómo se organiza el stock, la caja y las personas. Ver [Sedes](sedes.md).
- **La plataforma técnica se rehízo.** La API pasó de Cloudflare Workers con SQLite a un servidor propio con PostgreSQL, Redis y sesiones con renovación. No cambia lo que el negocio ve; sí lo que se puede construir encima (ver [Decisiones](../arquitectura/decisiones/0001-bun-elysia-postgres.md)).
- **Estado actual.** La venta y el inventario ya funcionan; la caja en pantalla y las sedes están pendientes (ver [Introducción](../intro.md#estado-del-producto)).

## Quién usa el sistema

| Rol | Qué hace | Guía |
|---|---|---|
| **Vendedor** (`seller`) | Registra ventas, consulta inventario, abre y cierra su caja | [Guía del vendedor](../guias/vendedor.md) |
| **Administrador** (`admin`) | Lo anterior, más gestionar el personal | [Guía del administrador](../guias/administrador.md) |

Moneda: soles peruanos (S/). Zona horaria: America/Lima.
