---
sidebar_position: 4
title: "0004 · Multi-sede: catálogo único, stock por sede"
---

# ADR 0004 — Multi-sede: catálogo único y stock por sede

**Estado:** propuesta (pendiente de las preguntas abiertas) · Requisitos: [Sedes](../../negocio/sedes.md) · Diseño: [Plan técnico](../plan-multisede.md)

## Contexto

La tienda pasó a operar en dos sedes. Los requisitos acordados son: stock separado por sede, caja y ventas por sede, usuarios asignados a una o a las dos sedes con libertad de moverse (y con cada movimiento registrado), y traslados de stock entre sedes con trazabilidad.

## Opciones

1. **Dos instalaciones independientes** (una base de datos por sede). Simple, pero duplica el catálogo, impide consolidar y hace imposible un traslado trazable.
2. **Un campo `sede` en cada tabla**, sin tabla de stock aparte. Obliga a duplicar variantes por sede y rompe el catálogo único.
3. **Una dimensión `sede`** (tabla de sedes, stock por variante y sede, `sede_id` en ventas y caja, sede activa por sesión). **Elegida.**

## Decisión

Adoptar la opción 3:

- El **catálogo es único**; el **stock** vive en `inventory_variant_stock (variante, sede)`.
- Las **ventas** y las **sesiones de caja** llevan `sede_id`.
- Los usuarios se asignan a sedes en una relación **muchos a muchos** y tienen una **sede activa por sesión**; cada cambio se registra.
- Los **traslados** son una transacción única que mueve stock y deja dos movimientos enlazados.

## Consecuencias

- **A favor:** un solo sistema, consolidado posible, trazabilidad completa y espacio para más de dos sedes sin rediseñar.
- **En contra:** el stock deja de ser una columna de la variante, lo que toca ventas, inventario, historial y la web; se necesita una migración de datos cuidadosa.
- **Condición:** confirmar con el negocio las [preguntas abiertas](../../negocio/sedes.md#preguntas-abiertas) (precios por sede, aprobación de traslados, elección de sede) antes de implementar.
