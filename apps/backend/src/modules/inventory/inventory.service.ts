import sql from '../../db/config';

export const inventoryService = {
  getInventory: async () => {
    // sql.json({}) tells the postgres.js driver to bind as jsonb parameter — no manual stringify needed
    const [res] = await sql`SELECT inventory.get_inventory(${sql.json({})}::json) as result`;
    return res.result;
  },

  createProduct: async (data: any) => {
    // Passing data as sql.json() avoids double-serialization that causes req->>'name' = null
    const [res] = await sql`SELECT inventory.create_product(${sql.json(data)}::json) as result`;
    return res.result;
  },

  adjustStock: async (data: any) => {
    const [res] = await sql`SELECT inventory.adjust_stock(${sql.json(data)}::json) as result`;
    return res.result;
  },

  getOrigins: async () => {
    // Direct query — camelCase transform applies here (postgres.camel in config)
    return await sql`SELECT id, name FROM inventory.origins ORDER BY name ASC`;
  },

  updateProduct: async (id: string, data: any) => {
    const [res] = await sql`SELECT inventory.update_product(${id}::integer, ${sql.json(data)}::json) as result`;
    return res.result;
  },

  deleteProduct: async (id: string) => {
    // Soft delete: update deleted_at
    const [res] = await sql`
      UPDATE inventory.products 
      SET deleted_at = NOW() 
      WHERE id = ${id} 
      RETURNING id
    `;
    return res;
  }
};
