import { Hono } from 'hono'
import type { Bindings } from '../../types/env'
import { createDb } from '../../db/config'
import { historyService } from './history.service'

export const historyController = new Hono<{ Bindings: Bindings }>()

historyController.get('/movements', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await historyService.getMovements(db))
})
