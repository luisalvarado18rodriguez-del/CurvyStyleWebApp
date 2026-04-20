import sql from '../../db/config';

export const inventoryService = {
  getInventory: async () => {
    // LLamada a la función de Postgres que retorna JSON
    const [res] = await sql`SELECT inventory.get_inventory('{}'::json) as result`;
    return res.result;
  },

  createProduct: async (data: any) => {
    // Enviamos todo el objeto 'data' como un solo JSON a Postgres
    const [res] = await sql`SELECT inventory.create_product(${JSON.stringify(data)}::json) as result`;
    return res.result;
  },

  adjustStock: async (data: any) => {
    // Enviamos los parámetros de ajuste como JSON
    const [res] = await sql`SELECT inventory.adjust_stock(${JSON.stringify(data)}::json) as result`;
    return res.result;
  },

  getOrigins: async () => {
    // Consulta simple directa a la tabla de orígenes
    return await sql`SELECT * FROM inventory.origins ORDER BY name ASC`;
  }
};




