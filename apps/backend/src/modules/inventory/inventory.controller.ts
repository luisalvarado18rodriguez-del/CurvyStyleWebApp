import { Elysia, t } from 'elysia';
import { inventoryService } from './inventory.service';

export const inventoryController = new Elysia({ prefix: '/inventory' })
  .get('/', () => inventoryService.getInventory())
  
  .get('/origins', () => inventoryService.getOrigins())
  
  .post('/', async ({ body }) => {
    return await inventoryService.createProduct(body as any);
  }, {
    body: t.Object({
      name: t.String(),
      description: t.Optional(t.String()),
      originId: t.Optional(t.Number()),
      category: t.Optional(t.String()),
      imageUrl: t.Optional(t.String()),
      variants: t.Array(t.Object({
        size: t.String(),
        price: t.Number(),
        stock: t.Number(),
        sku: t.Optional(t.String()),
        barcode: t.String()
      }))
    })
  })
  
  .post('/adjust-stock', async ({ body }) => {
    return await inventoryService.adjustStock(body as any);
  }, {
    body: t.Object({
      variantId: t.Number(),
      userId: t.Optional(t.Number()),
      quantityChange: t.Number(),
      reason: t.String()
    })
  })
  
  .put('/:id', async ({ params: { id }, body }) => {
    return await inventoryService.updateProduct(id, body as any);
  })
  
  .delete('/:id', async ({ params: { id } }) => {
    return await inventoryService.deleteProduct(id);
  });
