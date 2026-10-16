import type { MiddlewareHandler } from 'hono'
import type { Bindings } from '../types/env'
import { validateToken } from './jwt'

type AppMiddleware = MiddlewareHandler<{ Bindings: Bindings }>

export const requireAuth: AppMiddleware = async (c, next) => {
  const result = await validateToken(c.req.header('Authorization'), c.env.JWT_SECRET)
  if ('error' in result) return c.json({ message: result.error }, 401)
  await next()
}

export const requireAdmin: AppMiddleware = async (c, next) => {
  const result = await validateToken(c.req.header('Authorization'), c.env.JWT_SECRET)
  if ('error' in result) return c.json({ message: result.error }, 401)
  if (result.role !== 'admin') return c.json({ message: 'Acceso restringido a administradores' }, 403)
  await next()
}
