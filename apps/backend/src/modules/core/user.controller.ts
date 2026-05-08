import { Hono } from 'hono'
import type { Bindings } from '../../types/env'
import { createDb } from '../../db/config'
import { coreService } from './core.service'
import { hashPassword } from '../../core/password'

export const userController = new Hono<{ Bindings: Bindings }>()

userController.get('/', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await coreService.getUsers(db))
})

userController.post('/', async (c) => {
  try {
    const { password, ...userData } = await c.req.json()
    const db = createDb(c.env.DB)
    const passwordHash = await hashPassword(password)
    return c.json(await coreService.createUser(db, { ...userData, passwordHash }))
  } catch (error: any) {
    return c.json({ message: error.message }, 400)
  }
})

userController.put('/:id', async (c) => {
  try {
    const { password, ...userData } = await c.req.json()
    const db = createDb(c.env.DB)
    const updateData: any = { id: parseInt(c.req.param('id')), ...userData }
    if (password) updateData.passwordHash = await hashPassword(password)
    return c.json(await coreService.updateUser(db, updateData))
  } catch (error: any) {
    return c.json({ message: error.message }, 400)
  }
})

userController.delete('/:id', async (c) => {
  const db = createDb(c.env.DB)
  return c.json(await coreService.deleteUser(db, parseInt(c.req.param('id'))))
})
