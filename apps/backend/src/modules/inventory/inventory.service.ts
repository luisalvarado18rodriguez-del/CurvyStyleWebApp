import type { DB } from '../../db/config'
import * as schema from '../../db/schema'
import { eq, isNull, sql } from 'drizzle-orm'

export const inventoryService = {
  getInventory: async (db: DB) => {
    const products = await db
      .select({
        id: schema.inventoryProducts.id,
        name: schema.inventoryProducts.name,
        description: schema.inventoryProducts.description,
        originId: schema.inventoryProducts.originId,
        originName: schema.inventoryOrigins.name,
        category: schema.inventoryProducts.category,
        imageUrl: schema.inventoryProducts.imageUrl,
        createdAt: schema.inventoryProducts.createdAt,
      })
      .from(schema.inventoryProducts)
      .leftJoin(schema.inventoryOrigins, eq(schema.inventoryProducts.originId, schema.inventoryOrigins.id))
      .where(isNull(schema.inventoryProducts.deletedAt))
      .orderBy(sql`${schema.inventoryProducts.createdAt} DESC`)

    return Promise.all(products.map(async (p) => {
      const variants = await db.select().from(schema.inventoryProductVariants)
        .where(eq(schema.inventoryProductVariants.productId, p.id))
      return { ...p, totalStock: variants.reduce((s, v) => s + v.stock, 0), variants }
    }))
  },

  createProduct: async (db: DB, data: any) => {
    const [product] = await db.insert(schema.inventoryProducts).values({
      name: data.name,
      description: data.description ?? null,
      originId: data.originId ?? null,
      category: data.category ?? null,
      imageUrl: data.imageUrl ?? null,
    }).returning()

    if (data.variants?.length) {
      await db.insert(schema.inventoryProductVariants).values(
        data.variants.map((v: any) => ({
          productId: product.id,
          sku: v.sku ?? null,
          barcode: v.barcode,
          size: v.size,
          color: v.color ?? null,
          price: v.price,
          cost: v.cost ?? 0,
          stock: v.stock ?? 0,
        }))
      )
    }
    return { success: true, productId: product.id }
  },

  adjustStock: async (db: DB, data: any) => {
    const [variant] = await db.select({ stock: schema.inventoryProductVariants.stock })
      .from(schema.inventoryProductVariants)
      .where(eq(schema.inventoryProductVariants.id, data.variantId))

    if (!variant) throw new Error('Variante no encontrada')

    const newStock = variant.stock + data.quantityChange
    await db.update(schema.inventoryProductVariants)
      .set({ stock: newStock })
      .where(eq(schema.inventoryProductVariants.id, data.variantId))

    await db.insert(schema.inventoryAdjustments).values({
      variantId: data.variantId,
      userId: data.userId ?? null,
      quantityChange: data.quantityChange,
      reason: data.reason,
    })
    return { success: true, newStock }
  },

  getOrigins: async (db: DB) => {
    return db.select({ id: schema.inventoryOrigins.id, name: schema.inventoryOrigins.name })
      .from(schema.inventoryOrigins)
      .orderBy(schema.inventoryOrigins.name)
  },

  updateProduct: async (db: DB, id: string, data: any) => {
    const updates: any = {}
    if (data.name !== undefined) updates.name = data.name
    if (data.description !== undefined) updates.description = data.description
    if (data.originId !== undefined) updates.originId = data.originId
    if (data.category !== undefined) updates.category = data.category
    if (data.imageUrl !== undefined) updates.imageUrl = data.imageUrl
    updates.updatedAt = new Date().toISOString()
    const [product] = await db.update(schema.inventoryProducts)
      .set(updates).where(eq(schema.inventoryProducts.id, parseInt(id))).returning()
    return product
  },

  deleteProduct: async (db: DB, id: string) => {
    const [product] = await db.update(schema.inventoryProducts)
      .set({ deletedAt: new Date().toISOString() })
      .where(eq(schema.inventoryProducts.id, parseInt(id)))
      .returning({ id: schema.inventoryProducts.id })
    return product
  },
}
