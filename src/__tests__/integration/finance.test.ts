import { describe, it, expect, beforeAll, afterEach } from 'vitest'
import { env } from 'cloudflare:test'
import { financeController } from '../../modules/finance/finance.controller'
import {
  applySchema,
  applySeed,
  clearData,
  insertTestUser,
  insertTestSession,
} from '../helpers/db'

beforeAll(async () => {
  await applySchema()
  await applySeed()
})

afterEach(async () => {
  await clearData()
  await applySeed()
})

describe('GET /sessions', () => {
  it('returns 200 with an array', async () => {
    const res = await financeController.request(
      'http://localhost/sessions',
      { method: 'GET' },
      env
    )
    expect(res.status).toBe(200)
    expect(Array.isArray(await res.json())).toBe(true)
  })
})

describe('POST /sessions', () => {
  it('opens a session and returns sessionId', async () => {
    const user = await insertTestUser()

    const res = await financeController.request(
      'http://localhost/sessions',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, openingBalance: 200 }),
      },
      env
    )

    expect(res.status).toBe(200)
    const data = (await res.json()) as { success: boolean; sessionId: number }
    expect(data.success).toBe(true)
    expect(data.sessionId).toBeGreaterThan(0)
  })

  it('returns 400 when the user already has an open session', async () => {
    const user = await insertTestUser()
    await insertTestSession(user.id, 100)

    const res = await financeController.request(
      'http://localhost/sessions',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, openingBalance: 50 }),
      },
      env
    )

    expect(res.status).toBe(400)
    const data = (await res.json()) as { error: string }
    expect(data.error).toBeDefined()
  })
})

describe('GET /sessions/active', () => {
  it('returns 400 when userId query param is missing', async () => {
    const res = await financeController.request(
      'http://localhost/sessions/active',
      { method: 'GET' },
      env
    )
    expect(res.status).toBe(400)
  })

  it('returns 200 with session when user has an open session', async () => {
    const user = await insertTestUser()
    await insertTestSession(user.id, 100)

    const res = await financeController.request(
      `http://localhost/sessions/active?userId=${user.id}`,
      { method: 'GET' },
      env
    )

    expect(res.status).toBe(200)
    const data = (await res.json()) as { session: { userId: number } }
    expect(data.session).not.toBeNull()
    expect(data.session.userId).toBe(user.id)
  })

  it('returns 404 when user has no open session', async () => {
    const user = await insertTestUser()

    const res = await financeController.request(
      `http://localhost/sessions/active?userId=${user.id}`,
      { method: 'GET' },
      env
    )

    expect(res.status).toBe(404)
  })
})

describe('PATCH /sessions/:id/close', () => {
  it('closes the session and returns updated status and difference', async () => {
    const user = await insertTestUser()
    const session = await insertTestSession(user.id, 100)

    const res = await financeController.request(
      `http://localhost/sessions/${session.id}/close`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actualBalance: 115 }),
      },
      env
    )

    expect(res.status).toBe(200)
    const data = (await res.json()) as { status: string; difference: number }
    expect(data.status).toBe('closed')
    expect(data.difference).toBe(15)
  })

  it('returns 400 when session does not exist', async () => {
    const res = await financeController.request(
      'http://localhost/sessions/99999/close',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actualBalance: 0 }),
      },
      env
    )
    expect(res.status).toBe(400)
  })
})

describe('POST /sessions/:id/transactions', () => {
  it('adds an ingreso transaction and returns transactionId', async () => {
    const user = await insertTestUser()
    const session = await insertTestSession(user.id, 100)

    const res = await financeController.request(
      `http://localhost/sessions/${session.id}/transactions`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'ingreso', amount: 50, reason: 'Fondo adicional' }),
      },
      env
    )

    expect(res.status).toBe(200)
    const data = (await res.json()) as { success: boolean; transactionId: number }
    expect(data.success).toBe(true)
    expect(data.transactionId).toBeGreaterThan(0)
  })

  it('returns 400 when the session is already closed', async () => {
    const user = await insertTestUser()
    const session = await insertTestSession(user.id, 100)

    // Close the session first
    await financeController.request(
      `http://localhost/sessions/${session.id}/close`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actualBalance: 100 }),
      },
      env
    )

    const res = await financeController.request(
      `http://localhost/sessions/${session.id}/transactions`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'ingreso', amount: 10, reason: 'Test' }),
      },
      env
    )
    expect(res.status).toBe(400)
  })
})

describe('POST /reconciliations', () => {
  it('creates a reconciliation for an existing session', async () => {
    const user = await insertTestUser()
    const session = await insertTestSession(user.id, 100)

    const res = await financeController.request(
      'http://localhost/reconciliations',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.id,
          countedCash: 100,
          countedYape: 0,
          countedCard: 0,
        }),
      },
      env
    )

    expect(res.status).toBe(200)
    const data = (await res.json()) as { success: boolean; reconciliationId: number }
    expect(data.success).toBe(true)
    expect(data.reconciliationId).toBeGreaterThan(0)
  })

  it('returns 400 when the session does not exist', async () => {
    const res = await financeController.request(
      'http://localhost/reconciliations',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: 99999,
          countedCash: 0,
          countedYape: 0,
          countedCard: 0,
        }),
      },
      env
    )
    expect(res.status).toBe(400)
  })
})
