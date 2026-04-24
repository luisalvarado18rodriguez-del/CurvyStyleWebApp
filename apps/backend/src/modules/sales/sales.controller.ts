import { Elysia, t } from 'elysia';
import { salesService } from './sales.service';

export const salesController = new Elysia({ prefix: '/sales' })
  .get('/payment-methods', () => salesService.getPaymentMethods())
  
  .post('/', async ({ body, set }) => {
    const result = await salesService.processSale(body as any);
    if (!result.success) {
      set.status = 500;
      return result;
    }
    return result;
  }, {
    body: t.Object({
      userId: t.Number(),
      subtotal: t.Number(),
      discount: t.Optional(t.Number()),
      total: t.Number(),
      notes: t.Optional(t.String()),
      items: t.Array(t.Object({
        variantId: t.Number(),
        quantity: t.Number(),
        unitPrice: t.Number(),
        totalPrice: t.Number()
      })),
      payments: t.Array(t.Object({
        methodId: t.Number(),
        amount: t.Number(),
        reference: t.Optional(t.String())
      }))
    })
  });
