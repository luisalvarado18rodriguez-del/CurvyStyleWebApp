import { describe, it, expect, beforeAll, afterEach } from 'vitest'
import { env } from 'cloudflare:test'
import { salesController } from '../../modules/sales/sales.controller'
import { salesService } from '../../modules/sales/sales.service'
import { createDb } from '../../db/config'
import {
  applySchema,
  applySeed,
  clearData,
  insertTestUser,
  insertTestVariant,
} from '../helpers/db'

beforeAll(async () => {
  await applySchema()
  await applySeed()
})

afterEach(async () => {
  await clearData()
  await applySeed()
})

describe('GET /payment-methods', () => {
  it('returns 200 with an array of active payment methods', async () => {
    const res = await salesController.request(
      'http://localhost/payment-methods',
      { method: 'GET' },
      env
    )
    expect(res.status).toBe(200)
    const data = (await res.json()) as { id: number; name: string }[]
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(3)
    expect(data[0]).toHaveProperty('id')
    expect(data[0]).toHaveProperty('name')
  })
})

describe('POST /', () => {
  it('processes a sale and returns success with orderId', async () => {
    const user = await insertTestUser()
    const { variant } = await insertTestVariant(10)
    const [method] = await salesService.getPaymentMethods(createDb(env.DB))

    const res = await salesController.request(
      'http://localhost/',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          subtotal: 50,
          discount: 0,
          total: 50,
          items: [{ variantId: variant.id, quantity: 1, unitPrice: 50, totalPrice: 50 }],
          payments: [{ methodId: method.id, amount: 50 }],
        }),
      },
      env
    )

    expect(res.status).toBe(200)
    const data = (await res.json()) as { success: boolean; orderId: number }
    expect(data.success).toBe(true)
    expect(data.orderId).toBeGreaterThan(0)
  })

  it('returns 500 when sale processing fails (invalid variantId)', async () => {
    const user = await insertTestUser()
    const [method] = await salesService.getPaymentMethods(createDb(env.DB))

    const res = await salesController.request(
      'http://localhost/',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          subtotal: 50,
          discount: 0,
          total: 50,
          items: [{ variantId: 99999, quantity: 1, unitPrice: 50, totalPrice: 50 }],
          payments: [{ methodId: method.id, amount: 50 }],
        }),
      },
      env
    )

    expect(res.status).toBe(500)
    const data = (await res.json()) as { success: boolean }
    expect(data.success).toBe(false)
  })
})
