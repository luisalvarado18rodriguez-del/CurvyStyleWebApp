import sql from "../../db/config";

export const historyService = {
  getMovements: async () => {
    try {
      const rows = await sql`
        SELECT 
          sm.id,
          sm.type,
          sm.quantity,
          COALESCE(sm.unit_price, pv.price) as price,
          sm.notes,
          sm.created_at as "createdAt",
          p.name as "productName",
          pv.size,
          pv.sku,
          (
            SELECT json_agg(json_build_object('method', pm.name, 'amount', pay.amount))
            FROM sales.payments pay
            JOIN sales.payment_methods pm ON pay.method_id = pm.id
            WHERE pay.order_id = sm.reference_id AND sm.type = 'SALE'
          ) as payments,
          COALESCE(u.full_name, 'Sistema') as "userName"
        FROM inventory.stock_movements sm
        JOIN inventory.product_variants pv ON sm.variant_id = pv.id
        JOIN inventory.products p ON pv.product_id = p.id
        LEFT JOIN core.users u ON sm.user_id = u.id
        ORDER BY sm.created_at DESC
        LIMIT 500
      `;
      
      return rows;
    } catch (error: any) {
      // Si falla la BD, devolvemos un error descriptivo en lugar de lanzar excepción
      console.error("HISTORY SERVICE CRITICAL ERROR:", error);
      return [{
        id: -1,
        type: 'ERROR',
        quantity: 0,
        notes: `Error de BD: ${error.message}`,
        createdAt: new Date().toISOString(),
        productName: 'ERROR',
        userName: 'Sistema',
        size: '-'
      }];
    }
  }
};
