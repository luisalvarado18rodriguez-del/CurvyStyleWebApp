import sql from '../../db/config';

export const salesService = {
  getPaymentMethods: async () => {
    return await sql`SELECT id, name, requires_reference FROM sales.payment_methods WHERE is_active = true ORDER BY id ASC`;
  },

  processSale: async (data: any) => {
    const [res] = await sql`SELECT sales.process_sale(${sql.json(data)}::json) as result`;
    return res.result;
  }
};
