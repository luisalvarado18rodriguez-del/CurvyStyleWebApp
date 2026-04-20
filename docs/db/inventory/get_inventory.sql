-- Curvystyle - Inventory Query: Get All Inventory
-- Location: docs/db/inventory/get_inventory.sql

CREATE OR REPLACE FUNCTION inventory.get_inventory(req json)
RETURNS json
LANGUAGE plpgsql
AS $function$
DECLARE
    result json;
BEGIN
    SELECT json_agg(t) INTO result
    FROM (
        SELECT 
            p.*,
            o.name as origin_name,
            COALESCE((SELECT SUM(stock) FROM inventory.product_variants WHERE product_id = p.id), 0) as total_stock,
            (
                SELECT COALESCE(json_agg(v.*), '[]'::json)
                FROM inventory.product_variants v
                WHERE v.product_id = p.id
            ) as variants
        FROM inventory.products p
        LEFT JOIN inventory.origins o ON p.origin_id = o.id
        ORDER BY p.created_at DESC
    ) t;

    RETURN COALESCE(result, '[]'::json);
END
$function$;
