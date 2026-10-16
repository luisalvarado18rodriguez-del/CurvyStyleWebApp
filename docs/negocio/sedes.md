---
sidebar_position: 2
title: Sedes
---

# Sedes

:::info Estado
**Requisito por implementar.** Hoy el sistema no distingue sedes: un único inventario, una única caja y usuarios sin sede. Este documento fija qué se espera; el diseño técnico está en [Plan técnico multi-sede](../arquitectura/plan-multisede.md) y la decisión en el [ADR 0004](../arquitectura/decisiones/0004-multisede.md).
:::

La tienda opera en **dos sedes**. El negocio es el mismo; lo que se separa es dónde está el stock, dónde se cobra y quién trabaja dónde.

## Requisitos

### S1. Stock separado por sede

- Cada variante de producto tiene **su propio stock en cada sede**.
- Una venta descuenta el stock de **la sede donde se hace**, nunca de la otra.
- Un ajuste manual de inventario se aplica a **una sede concreta**.
- El catálogo (producto, variantes, precio) es **único**: se define una vez y existe en ambas sedes. El stock es lo que se separa.

### S2. Caja y ventas por sede

- Cada venta queda registrada con la **sede** en la que se hizo.
- Cada sesión de caja (apertura, ingresos y egresos, cierre y arqueo) pertenece a **una sede**.
- El historial y los reportes se pueden **filtrar por sede** y también ver **consolidados**.

### S3. Usuarios en una o varias sedes

- Un usuario puede estar **asignado a una o a las dos sedes**. No es restrictivo: una persona no queda atada a una sola sede.
- Un usuario puede **moverse entre sedes** durante su jornada o de un día a otro.
- **Cada cambio de sede queda registrado** (quién, desde dónde, hacia dónde, cuándo): el movimiento de las personas está mapeado.
- Una persona solo opera (vende, abre caja) en la sede en la que **está en ese momento**.

### S4. Traslados de stock entre sedes

- Se puede **trasladar stock de una sede a otra**: sale de una y entra en la otra.
- El traslado deja **trazabilidad** completa: variante, cantidad, sede de origen, sede de destino, quién lo hizo y cuándo.
- El stock total de la tienda **no cambia** con un traslado; solo cambia dónde está.

## Qué cambia para cada rol

| Rol | Antes | Con sedes |
|---|---|---|
| Vendedor | Vende y abre caja sin elegir lugar | Opera en su sede actual; si trabaja en ambas, elige o cambia de sede |
| Administrador | Ve un único inventario y una única caja | Ve ambas sedes, asigna personal y hace traslados |

## Preguntas abiertas

Lo siguiente **no está definido** y conviene decidirlo antes de implementar:

1. **Nombres de las sedes** y si pueden crecer a más de dos en el futuro.
2. **Precios:** ¿el precio de una variante es el mismo en las dos sedes o puede diferir?
3. **Cambio de sede:** ¿el usuario lo elige él mismo al iniciar sesión o lo asigna un administrador? ¿Puede cambiar con una caja abierta?
4. **Traslados:** ¿requieren aprobación o confirmación de recepción en la sede destino, o son inmediatos?
5. **Mínimos de stock** o alertas por sede.
6. **Reportes consolidados:** ¿qué debe ver cada rol? ¿El vendedor ve solo su sede?
7. **Datos existentes:** el stock y las ventas actuales, ¿a qué sede se asignan al migrar?
