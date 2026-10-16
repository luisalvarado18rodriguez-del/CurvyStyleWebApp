---
sidebar_position: 4
title: Reglas de negocio
---

# Reglas de negocio

Las reglas **vigentes** salen del comportamiento del sistema. Las marcadas **(sedes)** son requisitos nuevos aún sin implementar.

## Ventas

- Una venta se registra completa o no se registra: el descuento de stock y el pago se confirman juntos.
- El total pagado se reparte entre uno o varios métodos de pago. Yape/Plin y POS Niubiz están marcados como métodos que llevan **referencia** (la pantalla de venta la pide; la API la guarda si se envía).
- Cada línea de venta descuenta su cantidad del stock de **su variante**.
- Un descuento se aplica sobre el subtotal; el total es lo que se cobra.
- **(sedes)** El stock que se descuenta es el de la sede en la que se vende.

## Inventario

- El stock se lleva **por variante** (talla y color), no por producto.
- Todo ajuste manual queda ligado a quien lo hizo y puede llevar un **motivo**.
- Un producto eliminado se desactiva, no se borra: sus ventas e historial se conservan.
- **(sedes)** El catálogo es único y el stock es por sede.
- **(sedes)** Un traslado resta en el origen y suma en el destino a la vez; el total de la tienda no cambia.

## Caja

- Cada sesión de caja pertenece a un usuario y arranca con un saldo inicial.
- Los ingresos y egresos manuales ajustan el saldo esperado.
- Al cerrar se calcula la diferencia entre lo contado y lo esperado, y se guarda con una nota.
- El arqueo separa efectivo, Yape y tarjeta.
- Un usuario no puede tener dos sesiones de caja abiertas a la vez.
- **(sedes)** Cada sesión de caja pertenece a una sede.

## Personas y permisos

- Hay dos roles: **vendedor** y **administrador**. Solo el administrador gestiona personal y crea cuentas.
- Una cuenta desactivada no puede iniciar sesión ni renovar la sesión.
- Desactivar a un usuario o cambiar su contraseña **cierra sus sesiones** abiertas.
- **(sedes)** Un usuario puede estar asignado a una o a las dos sedes y cambiar entre ellas; cada cambio queda registrado.

## Trazabilidad

- Todo movimiento de stock y de caja guarda fecha y usuario.
- Los registros históricos no se editan; se corrigen con un nuevo movimiento.
