---
sidebar_position: 3
title: Procesos
---

# Procesos del negocio

Describen cómo funciona hoy cada proceso en el sistema. Las diferencias que traerán las sedes se marcan como **Con sedes**.

## Venta

1. El vendedor busca el producto (por nombre, código de barras o categoría) y agrega variantes al carrito, cada una con su cantidad.
2. Puede aplicar un **descuento** y escribir una **nota**.
3. Registra el **pago**. Se puede dividir entre varios métodos (por ejemplo, parte en efectivo y parte con Yape). Los métodos que lo requieren piden una **referencia** (número de operación).
4. Al confirmar, la venta queda en estado `COMPLETED`, se descuenta el stock de cada variante y se registra un movimiento de tipo `SALE` por cada una.

**Métodos de pago actuales:** Efectivo, Yape/Plin (con referencia) y POS Niubiz (con referencia).

**Con sedes:** la venta queda asociada a la sede en la que se hace y descuenta el stock de esa sede.

## Caja

1. **Apertura:** el usuario abre su sesión de caja con un **saldo inicial**. El saldo esperado empieza en ese valor.
2. **Durante el turno:** se registran **ingresos** y **egresos** manuales; cada uno ajusta el saldo esperado.
3. **Cierre:** el usuario cuenta el efectivo, informa el **saldo real** y el sistema calcula la **diferencia** (real − esperado).
4. **Arqueo:** se compara lo contado con lo que dice el sistema, separado por efectivo, Yape y tarjeta, con una observación.

**Con sedes:** cada sesión de caja pertenece a una sede, y el arqueo se hace por sede.

## Inventario

1. **Alta de producto:** nombre, descripción, categoría, procedencia, imagen (hasta 2 MB) y sus **variantes**. Cada variante tiene SKU, código de barras, talla, color, precio, costo y stock.
2. **Edición y baja:** un producto eliminado se **desactiva** (borrado lógico), no se destruye, para conservar el historial.
3. **Ajuste de stock:** suma o resta unidades a una variante, con un **motivo** opcional; queda registrado quién lo hizo.

**Con sedes:** el stock se lleva por sede y se agrega el proceso de traslado (ver abajo).

## Historial

Toda variación de stock genera un movimiento (venta o ajuste) con fecha, usuario, variante y cantidad. El historial permite reconstruir qué pasó con una variante.

## Traslado de stock entre sedes (con sedes)

1. El usuario elige la variante, la cantidad, la sede de origen y la de destino.
2. El stock baja en la sede de origen y sube en la de destino, en una sola operación.
3. Queda un registro del traslado y los dos movimientos de stock asociados.

Los puntos pendientes de este proceso están en [Preguntas abiertas](sedes.md#preguntas-abiertas).
