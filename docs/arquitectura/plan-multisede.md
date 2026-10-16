---
sidebar_position: 4
title: Plan técnico multi-sede
---

# Plan técnico multi-sede

:::caution Propuesta
Diseño para implementar los [requisitos de sedes](../negocio/sedes.md). **No está implementado.** Varias decisiones dependen de las [preguntas abiertas](../negocio/sedes.md#preguntas-abiertas); donde falta una respuesta se indica la suposición. Decisión asociada: [ADR 0004](decisiones/0004-multisede.md).
:::

## Idea central

Una **sede** es una dimensión que atraviesa tres cosas: **dónde está el stock**, **dónde se hace una venta o una caja** y **dónde está trabajando una persona**. El catálogo sigue siendo único.

## Modelo de datos propuesto

### Tablas nuevas

| Tabla | Para qué | Columnas |
|---|---|---|
| `core_sedes` | Las sedes | `id`, `name`, `code` (único), `active`, `created_at` |
| `core_user_sedes` | En qué sedes **puede** trabajar cada usuario (relación muchos a muchos) | `user_id`, `sede_id`, `assigned_at` — clave primaria `(user_id, sede_id)` |
| `core_user_sede_log` | Registro de **cada cambio de sede** de una persona | `id`, `user_id`, `from_sede_id` (nulo al iniciar), `to_sede_id`, `moved_at`, `actor_id` |
| `inventory_variant_stock` | Stock por variante y sede (reemplaza `inventory_product_variants.stock`) | `variant_id`, `sede_id`, `stock` — clave `(variant_id, sede_id)`, `CHECK stock >= 0` |
| `inventory_transfers` | Traslados entre sedes | `id`, `variant_id`, `quantity`, `from_sede_id`, `to_sede_id`, `user_id`, `notes`, `created_at` |

### Tablas existentes que ganan `sede_id`

| Tabla | Efecto |
|---|---|
| `sales_orders` | La venta queda en la sede en la que se hizo |
| `finance_cash_sessions` | Cada caja pertenece a una sede; el arqueo hereda la sede de su sesión |
| `inventory_stock_movements` | Cada movimiento indica en qué sede ocurrió; se añaden los tipos `TRANSFER_OUT` y `TRANSFER_IN` |
| `inventory_adjustments` | Un ajuste se aplica a una sede concreta |
| `core_sessions` | **Sede activa** de esa sesión (ver abajo) |

Se añade además un índice único parcial para garantizar **una sola caja abierta por usuario** (`status = 'open'`).

## Sede activa

Un usuario puede estar asignado a las dos sedes, pero **en cada momento opera en una**: la **sede activa** de su sesión (`core_sessions.sede_id`).

- Al iniciar sesión: si tiene una sola sede asignada, esa; si tiene dos, la última usada (o se le pide elegir). *Suposición: pendiente de la pregunta 3.*
- Cambiar de sede: `POST /auth/switch-sede` actualiza la sesión, inserta una fila en `core_user_sede_log` y devuelve un access token nuevo con el `sedeId` actualizado.
- El guard expone `authUser.sedeId` a los handlers. Las rutas que operan sobre una sede (vender, abrir caja, ajustar stock) la toman de ahí; un administrador puede indicar otra explícitamente.

## Traslados

Un traslado es **una sola transacción** que:

1. Bloquea las dos filas de stock (en un orden fijo por `sede_id`, para evitar bloqueos mutuos).
2. Comprueba que el origen tiene stock suficiente.
3. Resta en el origen y suma en el destino.
4. Inserta el traslado y **dos** movimientos de stock (`TRANSFER_OUT` y `TRANSFER_IN`) enlazados por `reference_id`.

*Suposición: inmediato, sin confirmación de recepción (pregunta 4). Si se exigiera confirmar, el traslado tendría un estado `pending` y el stock quedaría «en tránsito».*

## Cambios en la API

| Ruta | Cambio |
|---|---|
| `GET /sedes` | Nueva: lista las sedes (y cuáles tiene asignadas el usuario) |
| `POST /auth/switch-sede` | Nueva: cambia la sede activa |
| `GET/PUT /users/:id/sedes` | Nuevas (admin): ver y asignar sedes a un usuario |
| `GET /inventory` | Devuelve el stock de la sede activa; `?sedeId=` o `?consolidado=true` para el administrador |
| `POST /inventory/adjust-stock` | Aplica a la sede activa |
| `POST /inventory/transfers` | Nueva: crea un traslado |
| `POST /sales` | Descuenta de la sede activa y guarda `sedeId` |
| `/finance/*` | Las sesiones de caja llevan sede; los listados se filtran por sede |
| `GET /history/movements` | Filtro `sedeId` y columna de sede |

El contrato actual se mantiene: un cliente que no conozca las sedes sigue funcionando mientras tenga una sola asignada.

## Cambios en la web

- Selector de sede en la cabecera (solo si el usuario tiene más de una).
- Filtro por sede en Inventario, Historial y Caja; vista consolidada para el administrador.
- Pantalla de traslados.
- Asignación de sedes en el formulario de Usuarios.

## Migración de datos

1. Crear `core_sedes` y sembrar las dos sedes (nombres por definir, pregunta 1).
2. Crear `inventory_variant_stock` copiando el stock actual de cada variante a **una sede por defecto** (pregunta 7) y, con una migración posterior, retirar la columna `stock` de la variante.
3. Asignar la sede por defecto a todas las ventas, cajas, ajustes y movimientos existentes.
4. Asignar a todos los usuarios la sede por defecto.
5. Hacer `sede_id` obligatorio una vez rellenado.

## Fases

| Fase | Contenido | Resultado visible |
|---|---|---|
| 1 | Esquema, migración y servicios con tests | Nada aún: la API funciona igual con una sede |
| 2 | Sede activa, asignación de usuarios, `switch-sede` y su registro | Cambio de sede |
| 3 | Stock por sede, ventas y caja por sede, traslados | Operación completa por sede |
| 4 | Web: selector, filtros y traslados; reportes consolidados | Experiencia final |

## Riesgos

- **Concurrencia en stock:** dos ventas o un traslado a la vez sobre la misma variante. Mitigación: transacciones con bloqueo de fila y la restricción `CHECK stock >= 0`.
- **Migración de stock:** una asignación equivocada a la sede por defecto falsea el inventario. Mitigación: confirmar el reparto real con la tienda antes de migrar.
- **Cambio de contrato:** el `stock` de la variante deja de ser un número único. Mitigación: devolver el stock de la sede activa con el mismo nombre de campo, y añadir el detalle por sede aparte.
