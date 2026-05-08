import { Hono } from 'hono'
import type { Bindings } from '../../types/env'
import { createDb } from '../../db/config'
import { inventoryService } from './inventory.service'

export const inventoryController = new Hono<{ Bindings: Bindings }>()

inventoryController.get('/', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await inventoryService.getInventory(db))
})

inventoryController.get('/origins', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await inventoryService.getOrigins(db))
})

inventoryController.post('/upload-image', async (c) => {
  try {
    const formData = await c.req.formData()
    const file = formData.get('file') as File
    const ext = file.name.split('.').pop() || 'jpg'
    const key = `products/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    await c.env.R2.put(key, await file.arrayBuffer(), {
      httpMetadata: { contentType: file.type },
    })
    return c.json({ imageUrl: key })
  } catch (error: any) {
    return c.json({ error: error.message }, 500)
  }
})

inventoryController.post('/', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await inventoryService.createProduct(db, await c.req.json()))
})

inventoryController.post('/adjust-stock', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await inventoryService.adjustStock(db, await c.req.json()))
})

inventoryController.put('/:id', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await inventoryService.updateProduct(db, c.req.param('id'), await c.req.json()))
})

inventoryController.delete('/:id', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await inventoryService.deleteProduct(db, c.req.param('id')))
})
