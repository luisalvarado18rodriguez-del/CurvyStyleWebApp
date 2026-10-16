import { describe, it, expect, beforeAll, afterEach } from 'vitest'
import { env } from 'cloudflare:test'
import app from '../../index'
import { generateToken } from '../../core/jwt'
import { applySchema, applySeed, clearData } from '../helpers/db'

const testEnv = { ...env, JWT_SECRET: 'test-secret' }

const bearer = async (role: 'admin' | 'seller') => ({
  Authorization: `Bearer ${await generateToken({ id: 1, role }, 'test-secret')}`,
})

const request = (path: string, init: RequestInit = {}) =>
  app.request(`http://localhost${path}`, init, testEnv)

beforeAll(async () => {
  await applySchema()
  await applySeed()
})

afterEach(async () => {
  await clearData()
  await applySeed()
})

describe('access control', () => {
  it.each(['/users', '/inventory', '/sales/payment-methods', '/finance/sessions', '/history/movements'])(
    'rejects %s without a token',
    async (path) => {
      expect((await request(path)).status).toBe(401)
    }
  )

  it('lets a seller read inventory but not manage users', async () => {
    const headers = await bearer('seller')
    expect((await request('/inventory', { headers })).status).toBe(200)
    expect((await request('/users', { headers })).status).toBe(403)
  })

  it('rejects register for sellers and anonymous callers', async () => {
    const init = { method: 'POST', body: JSON.stringify({ email: 'x@y.com', password: 'Abc12345!' }) }
    expect((await request('/auth/register', init)).status).toBe(401)
    const seller = await bearer('seller')
    expect((await request('/auth/register', { ...init, headers: seller })).status).toBe(403)
  })

  it('register by admin never returns the password hash', async () => {
    const res = await request('/auth/register', {
      method: 'POST',
      headers: { ...(await bearer('admin')), 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nuevo@y.com', password: 'Abc12345!', full_name: 'Nuevo' }),
    })
    expect(res.status).toBe(200)
    const data = (await res.json()) as { user: Record<string, unknown> }
    expect(data.user).not.toHaveProperty('passwordHash')
  })
})
