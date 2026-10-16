---
sidebar_position: 2
title: Modelo de datos
---

# Modelo de datos

PostgreSQL, definido en `apps/api/src/db/schema.ts` con Drizzle. Los importes son `numeric(12,2)` y las fechas `timestamp with time zone`. Las tablas llevan el prefijo de su dominio.

:::info Sedes
Este modelo es el **actual, sin sedes**. Los cambios previstos están en [Plan técnico multi-sede](plan-multisede.md).
:::

## Núcleo (`core_*`)

| Tabla | Columnas principales |
|---|---|
| `core_users` | `id`, `email` (único), `password_hash`, `full_name`, `role` (`admin` o `seller`), `enable`, `created_at`, `updated_at` |
| `core_sessions` | `id` (es el `sid` del token), `user_id`, `refresh_token_hash`, `device`, `ip_address`, `created_at`, `last_used_at`, `expires_at`, `revoked_at` |

## Inventario (`inventory_*`)

| Tabla | Columnas principales |
|---|---|
| `inventory_origins` | `id`, `name` |
| `inventory_categories` | `id`, `name`, `description` |
| `inventory_products` | `id`, `name`, `description`, `origin_id`, `category_id`, `category`, `image_url`, `deleted_at` (borrado lógico) |
| `inventory_product_variants` | `id`, `product_id`, `sku`, `barcode`, `size`, `color`, `price`, `cost`, **`stock`** |
| `inventory_adjustments` | `id`, `variant_id`, `user_id`, `quantity_change`, `reason` |
| `inventory_stock_movements` | `id`, `variant_id`, `user_id`, `type` (por ejemplo `SALE`), `quantity`, `unit_price`, `reference_id`, `notes` |

## Ventas (`sales_*`)

| Tabla | Columnas principales |
|---|---|
| `sales_payment_methods` | `id`, `name`, `requires_reference`, `is_active` |
| `sales_orders` | `id`, `user_id`, `status` (`COMPLETED`), `subtotal`, `discount`, `total`, `notes` |
| `sales_order_items` | `id`, `order_id`, `variant_id`, `quantity`, `unit_price`, `total_price` |
| `sales_payments` | `id`, `order_id`, `method_id`, `amount`, `reference` |

## Caja (`finance_*`)

| Tabla | Columnas principales |
|---|---|
| `finance_cash_sessions` | `id`, `user_id`, `opened_at`, `closed_at`, `opening_balance`, `expected_balance`, `actual_balance`, `difference`, `status` (`open` o `closed`), `notes` |
| `finance_cash_transactions` | `id`, `session_id`, `type` (`ingreso` o `egreso`), `amount`, `reason` |
| `finance_reconciliations` | `id`, `session_id`, `counted_cash`, `counted_yape`, `counted_card`, `system_cash`, `system_yape`, `system_card`, `observation` |

## Relaciones

```text
core_users ─┬─< core_sessions
            ├─< sales_orders ─┬─< sales_order_items >─ inventory_product_variants
            │                 └─< sales_payments  >─ sales_payment_methods
            ├─< finance_cash_sessions ─┬─< finance_cash_transactions
            │                          └─< finance_reconciliations
            └─< inventory_adjustments / inventory_stock_movements >─ inventory_product_variants

inventory_origins, inventory_categories ─< inventory_products ─< inventory_product_variants
```

## Notas de diseño

- El **stock vive en la variante** (`inventory_product_variants.stock`). Es el punto que cambia con las sedes.
- Una venta confirmada, el descuento de stock y su movimiento se escriben en una **única transacción**.
- Los productos se **desactivan** (`deleted_at`), no se borran, para conservar el historial.
- Las migraciones se generan con `drizzle-kit` a partir del esquema y se aplican con `bun run db:migrate`.
