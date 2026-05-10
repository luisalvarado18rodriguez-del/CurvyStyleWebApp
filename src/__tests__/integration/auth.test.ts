import { describe, it, expect, beforeAll, afterEach } from 'vitest'
import { env } from 'cloudflare:test'
import { authController } from '../../modules/core/auth.controller'
import {
  applySchema,
  applySeed,
  clearData,
  insertTestUser,
  insertTestUserWithPassword,
} from '../helpers/db'

beforeAll(async () => {
  await applySchema()
  await applySeed()
})

afterEach(async () => {
  await clearData()
  await applySeed()
})

// ── GET /generate-password ──────────────────────────────────────────────────

describe('GET /generate-password', () => {
  it('returns a non-empty password string', async () => {
    const res = await authController.request(
      'http://localhost/generate-password',
      { method: 'GET' },
      env
    )
    expect(res.status).toBe(200)
    const data = (await res.json()) as { password: string }
    expect(typeof data.password).toBe('string')
    expect(data.password.length).toBeGreaterThan(0)
  })
})

// ── POST /register ──────────────────────────────────────────────────────────

describe('POST /register', () => {
  it('creates a user and returns 200 with a success message', async () => {
    const res = await authController.request(
      'http://localhost/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'nuevo@curvystyle.com',
          password: 'Password123!',
          full_name: 'Nuevo Usuario',
          role: 'seller',
        }),
      },
      env
    )
    expect(res.status).toBe(200)
    const data = (await res.json()) as { message: string; user: { id: number } }
    expect(data.message).toContain('creado')
    expect(data.user.id).toBeGreaterThan(0)
  })

  it('returns 400 when email is missing', async () => {
    const res = await authController.request(
      'http://localhost/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'Password123!', full_name: 'Sin Email' }),
      },
      env
    )
    expect(res.status).toBe(400)
    const data = (await res.json()) as { message: string }
    expect(data.message).toBeDefined()
  })

  it('returns 400 when email is already registered', async () => {
    await insertTestUser({ email: 'duplicado@curvystyle.com' })

    const res = await authController.request(
      'http://localhost/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'duplicado@curvystyle.com',
          password: 'Password123!',
          full_name: 'Duplicado',
        }),
      },
      env
    )
    expect(res.status).toBe(400)
    const data = (await res.json()) as { message: string }
    expect(data.message).toContain('registrado')
  })
})

// ── POST /login ─────────────────────────────────────────────────────────────

describe('POST /login', () => {
  it('returns 200 with token and user data for valid credentials', async () => {
    await insertTestUserWithPassword('Contraseña123!', { email: 'login@curvystyle.com' })

    const res = await authController.request(
      'http://localhost/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'login@curvystyle.com', password: 'Contraseña123!' }),
      },
      env
    )
    expect(res.status).toBe(200)
    const data = (await res.json()) as { token: string; user: { email: string } }
    expect(typeof data.token).toBe('string')
    expect(data.token.split('.').length).toBe(3)
    expect(data.user.email).toBe('login@curvystyle.com')
  })

  it('returns 401 for wrong password', async () => {
    await insertTestUserWithPassword('CorrectPass!', { email: 'wrongpass@curvystyle.com' })

    const res = await authController.request(
      'http://localhost/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'wrongpass@curvystyle.com', password: 'WrongPass!' }),
      },
      env
    )
    expect(res.status).toBe(401)
  })

  it('returns 401 for non-existent user', async () => {
    const res = await authController.request(
      'http://localhost/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'noexiste@curvystyle.com', password: 'Pass123!' }),
      },
      env
    )
    expect(res.status).toBe(401)
  })

  it('returns 403 for a disabled account', async () => {
    await insertTestUserWithPassword('Pass123!', {
      email: 'inactivo@curvystyle.com',
      enable: false,
    })

    const res = await authController.request(
      'http://localhost/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'inactivo@curvystyle.com', password: 'Pass123!' }),
      },
      env
    )
    expect(res.status).toBe(403)
  })
})

// ── POST /verify-token ───────────────────────────────────────────────────────

describe('POST /verify-token', () => {
  it('returns 200 with refreshed token for a valid JWT', async () => {
    await insertTestUserWithPassword('Pass123!', { email: 'verify@curvystyle.com' })

    // Login first to get a valid token
    const loginRes = await authController.request(
      'http://localhost/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'verify@curvystyle.com', password: 'Pass123!' }),
      },
      env
    )
    const { token } = (await loginRes.json()) as { token: string }

    const verifyRes = await authController.request(
      'http://localhost/verify-token',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      },
      env
    )
    expect(verifyRes.status).toBe(200)
    const data = (await verifyRes.json()) as { token: string; user: { email: string } }
    expect(typeof data.token).toBe('string')
    expect(data.user.email).toBe('verify@curvystyle.com')
  })

  it('returns 401 for an invalid token', async () => {
    const res = await authController.request(
      'http://localhost/verify-token',
      {
        method: 'POST',
        headers: { Authorization: 'Bearer invalid.token.here' },
      },
      env
    )
    expect(res.status).toBe(401)
  })

  it('returns 401 when Authorization header is missing', async () => {
    const res = await authController.request(
      'http://localhost/verify-token',
      { method: 'POST' },
      env
    )
    expect(res.status).toBe(401)
  })
})
