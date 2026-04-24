-- Curvystyle - Inventory Query: Get All Inventory
-- Location: docs/db/inventory/get_inventory.sql
-- Note: aliases use camelCase because postgres.camel transform does NOT apply
--       inside JSON returned by PL/pgSQL functions.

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
            p.id,
            p.name,
            p.description,
            p.origin_id       AS "originId",
            o.name            AS "originName",
            p.category,
            p.image_url       AS "imageUrl",
            COALESCE(
                (SELECT SUM(stock) FROM inventory.product_variants WHERE product_id = p.id),
                0
            )                 AS "totalStock",
            (
                SELECT COALESCE(json_agg(
                    json_build_object(
                        'id',        v.id,
                        'productId', v.product_id,
                        'sku',       v.sku,
                        'barcode',   v.barcode,
                        'size',      v.size,
                        'color',     v.color,
                        'price',     v.price,
                        'stock',     v.stock
                    )
                ), '[]'::json)
                FROM inventory.product_variants v
                WHERE v.product_id = p.id
            )                 AS variants
        FROM inventory.products p
        LEFT JOIN inventory.origins o ON p.origin_id = o.id
        WHERE p.deleted_at IS NULL
        ORDER BY p.created_at DESC
    ) t;

    RETURN COALESCE(result, '[]'::json);
END
$function$;
