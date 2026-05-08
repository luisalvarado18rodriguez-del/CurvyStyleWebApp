import { Hono } from 'hono'
import type { Bindings } from '../../types/env'
import { createDb } from '../../db/config'
import { coreService } from './core.service'
import { generateToken, validateToken } from '../../core/jwt'
import { hashPassword, verifyPassword } from '../../core/password'
import { generarContrasenaFacilDeDecir } from '../../core/segurity/password'

export const authController = new Hono<{ Bindings: Bindings }>()

authController.post('/login', async (c) => {
  const { email, password } = await c.req.json()
  const db = createDb(c.env.DB)

  const credentials = await coreService.getUserCredentials(db, email)
  if (!credentials) return c.json({ message: 'Credenciales inválidas (Usuario no encontrado)' }, 401)
  if (!credentials.passwordHash) return c.json({ message: 'Credenciales inválidas (Error de configuración)' }, 401)
  if (credentials.enable === false) return c.json({ message: 'Cuenta inactiva. Contacte al administrador.' }, 403)

  const isValid = await verifyPassword(password, credentials.passwordHash)
  if (!isValid) return c.json({ message: 'Credenciales inválidas (Contraseña incorrecta)' }, 401)

  const user = await coreService.getUserLoginData(db, credentials.id)
  const token = await generateToken(
    { id: user!.id, email: user!.email, fullName: user!.fullName, role: user!.role },
    c.env.JWT_SECRET
  )
  return c.json({ user, token, expiresIn: '1d' })
})

authController.post('/verify-token', async (c) => {
  const db = createDb(c.env.DB)
  const decoded = await validateToken(c.req.header('Authorization'), c.env.JWT_SECRET)
  if ('error' in decoded) return c.json({ message: decoded.error }, decoded.status as 401)

  const user = await coreService.getUserLoginData(db, decoded.id as number)
  const token = await generateToken(
    { id: user!.id, email: user!.email, fullName: user!.fullName, role: user!.role },
    c.env.JWT_SECRET
  )
  return c.json({ user, token })
})

authController.get('/generate-password', (c) => {
  return c.json({ password: generarContrasenaFacilDeDecir(10) })
})

authController.post('/register', async (c) => {
  const body = await c.req.json()
  const { email, password, full_name, role } = body
  const db = createDb(c.env.DB)

  if (!email) return c.json({ message: 'El correo electrónico es requerido' }, 400)

  const existing = await coreService.getUserCredentials(db, email)
  if (existing) return c.json({ message: 'El correo electrónico ya está registrado' }, 400)

  const password_hash = await hashPassword(password)
  const user = await coreService.saveUser(db, { email, password_hash, full_name, role })
  return c.json({ message: 'Usuario creado correctamente', user })
})
