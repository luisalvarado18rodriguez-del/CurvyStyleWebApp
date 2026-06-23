import { describe, it, expect, beforeAll, afterEach } from 'vitest'
import { env } from 'cloudflare:test'
import { inventoryController } from '../../modules/inventory/inventory.controller'
import * as schema from '../../db/schema'
import {
  applySchema,
  applySeed,
  clearData,
  getDb,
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

// ── GET / ────────────────────────────────────────────────────────────────────

describe('GET /', () => {
  it('returns 200 with an empty array when no products exist', async () => {
    const res = await inventoryController.request('http://localhost/', { method: 'GET' }, env)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([])
  })

  it('returns products with variants and totalStock', async () => {
    await insertTestVariant(8)
    const res = await inventoryController.request('http://localhost/', { method: 'GET' }, env)
    expect(res.status).toBe(200)
    const data = (await res.json()) as { totalStock: number; variants: unknown[] }[]
    expect(data).toHaveLength(1)
    expect(data[0].totalStock).toBe(8)
    expect(data[0].variants).toHaveLength(1)
  })
})

// ── GET /origins ─────────────────────────────────────────────────────────────

describe('GET /origins', () => {
  it('returns 200 with an array', async () => {
    const res = await inventoryController.request(
      'http://localhost/origins',
      { method: 'GET' },
      env
    )
    expect(res.status).toBe(200)
    expect(Array.isArray(await res.json())).toBe(true)
  })
})

// ── POST / ───────────────────────────────────────────────────────────────────

describe('POST /', () => {
  it('creates a product and returns productId', async () => {
    const res = await inventoryController.request(
      'http://localhost/',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Camiseta Nueva',
          variants: [{ barcode: 'BC-100', size: 'M', price: 60, cost: 30, stock: 20 }],
        }),
      },
      env
    )
    expect(res.status).toBe(200)
    const data = (await res.json()) as { success: boolean; productId: number }
    expect(data.success).toBe(true)
    expect(data.productId).toBeGreaterThan(0)
  })
})

// ── PUT /:id ─────────────────────────────────────────────────────────────────

describe('PUT /:id', () => {
  it('updates product fields and returns the updated product', async () => {
    const { product } = await insertTestVariant()
    const res = await inventoryController.request(
      `http://localhost/${product.id}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Nombre Modificado', category: 'Accesorios' }),
      },
      env
    )
    expect(res.status).toBe(200)
    const data = (await res.json()) as { name: string; category: string }
    expect(data.name).toBe('Nombre Modificado')
    expect(data.category).toBe('Accesorios')
  })
})

// ── DELETE /:id ───────────────────────────────────────────────────────────────

describe('DELETE /:id', () => {
  it('soft-deletes the product and it no longer appears in GET /', async () => {
    const { product } = await insertTestVariant()

    const deleteRes = await inventoryController.request(
      `http://localhost/${product.id}`,
      { method: 'DELETE' },
      env
    )
    expect(deleteRes.status).toBe(200)

    const listRes = await inventoryController.request('http://localhost/', { method: 'GET' }, env)
    const data = (await listRes.json()) as unknown[]
    expect(data).toHaveLength(0)
  })
})

// ── POST /adjust-stock ────────────────────────────────────────────────────────

describe('POST /adjust-stock', () => {
  it('adjusts stock and returns newStock', async () => {
    const user = await insertTestUser()
    const { variant } = await insertTestVariant(10)

    const res = await inventoryController.request(
      'http://localhost/adjust-stock',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId: variant.id,
          userId: user.id,
          quantityChange: 5,
          reason: 'Reposición',
        }),
      },
      env
    )
    expect(res.status).toBe(200)
    const data = (await res.json()) as { success: boolean; newStock: number }
    expect(data.success).toBe(true)
    expect(data.newStock).toBe(15)
  })

  it('returns error when variant does not exist', async () => {
    const res = await inventoryController.request(
      'http://localhost/adjust-stock',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId: 99999, quantityChange: 1, reason: 'Test' }),
      },
      env
    )
    // Controller does not wrap adjustStock in try/catch — error bubbles to global handler
    expect(res.status).toBeGreaterThanOrEqual(400)
  })
})
