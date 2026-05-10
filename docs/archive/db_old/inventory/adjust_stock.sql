-- Curvystyle - Inventory Query: Adjust Stock
-- Location: docs/db/inventory/adjust_stock.sql

CREATE OR REPLACE FUNCTION inventory.adjust_stock(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    result json;
BEGIN
    -- 1. Log adjustment
    INSERT INTO inventory.inventory_adjustments (variant_id, user_id, quantity_change, reason)
    VALUES (
        (req->>'variantId')::integer, 
        (req->>'userId')::integer, 
        (req->>'quantityChange')::integer, 
        COALESCE(req->>'reason', '')
    );

    -- 2. Update stock
    UPDATE inventory.product_variants
    SET stock = stock + (req->>'quantityChange')::integer, updated_at = NOW()
    WHERE id = (req->>'variantId')::integer
    RETURNING json_build_object('id', id, 'stock', stock) INTO result;

    RETURN result;
END
$function$;
