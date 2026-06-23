import { Hono } from 'hono'
import type { Bindings } from '../../types/env'
import { createDb } from '../../db/config'
import { financeService } from './finance.service'

export const financeController = new Hono<{ Bindings: Bindings }>()

financeController.get('/sessions', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await financeService.getSessions(db))
})

financeController.post('/sessions', async (c) => {
  try {
    const db = createDb(c.env.DB)
    return c.json(await financeService.openSession(db, await c.req.json()))
  } catch (err: any) {
    return c.json({ error: err.message }, 400)
  }
})

financeController.get('/sessions/active', async (c) => {
  const userId = Number(c.req.query('userId'))
  if (!userId) return c.json({ error: 'userId query param is required' }, 400)
  const db = createDb(c.env.DB)
  const session = await financeService.getActiveSession(db, userId)
  if (!session) return c.json({ session: null }, 404)
  return c.json({ session })
})

financeController.patch('/sessions/:id/close', async (c) => {
  try {
    const db = createDb(c.env.DB)
    const body = await c.req.json()
    return c.json(await financeService.closeSession(db, { sessionId: Number(c.req.param('id')), ...body }))
  } catch (err: any) {
    return c.json({ error: err.message }, 400)
  }
})

financeController.post('/sessions/:id/transactions', async (c) => {
  try {
    const db = createDb(c.env.DB)
    const body = await c.req.json()
    return c.json(await financeService.addTransaction(db, { sessionId: Number(c.req.param('id')), ...body }))
  } catch (err: any) {
    return c.json({ error: err.message }, 400)
  }
})

financeController.post('/reconciliations', async (c) => {
  try {
    const db = createDb(c.env.DB)
    return c.json(await financeService.createReconciliation(db, await c.req.json()))
  } catch (err: any) {
    return c.json({ error: err.message }, 400)
  }
})
