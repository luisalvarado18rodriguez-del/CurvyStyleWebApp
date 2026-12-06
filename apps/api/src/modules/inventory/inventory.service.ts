import { and, desc, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { badRequest, conflict, notFound } from "../../core/errors";
import type { DB } from "../../db/connection";
import * as schema from "../../db/schema";
import { catalogService } from "./catalog.service";

type Transaction = Parameters<Parameters<DB["transaction"]>[0]>[0];
type Executor = DB | Transaction;

export type VariantInput = {
  id?: number;
  barcode: string;
  size: string;
  price: number;
  sku?: string | null;
  color?: string | null;
  cost?: number;
  stock?: number;
};
export type ProductInput = {
  name: string;
  description?: string | null;
  originId?: number | null;
  categoryId?: number | null;
  imageUrl?: string | null;
  variants?: VariantInput[];
};
export type ProductUpdate = Partial<ProductInput>;
export type StockInput = {
  variantId: number;
  userId?: number;
  quantityChange: number;
  reason?: string;
};
export type ReportInput = {
  variantId: number;
  reportedBy: number;
  countedStock: number;
  reason: string;
  note?: string;
};

const variantTable = schema.inventoryProductVariants;
const reporter = alias(schema.coreUsers, "reporter");
const reviewer = alias(schema.coreUsers, "reviewer");

// New stock always enters with a movement so the history explains it.
async function recordMovement(
  db: Executor,
  movement: {
    variantId: number;
    userId?: number | null;
    type: "INITIAL" | "ADJUSTMENT";
    quantity: number;
    notes: string;
    referenceId?: number;
  },
) {
  await db.insert(schema.inventoryStockMovements).values({
    ...movement,
    userId: movement.userId ?? null,
    referenceId: movement.referenceId ?? null,
  });
}

async function insertVariants(
  tx: Transaction,
  productId: number,
  variants: VariantInput[],
  userId?: number,
) {
  if (!variants.length) return;
  const created = await tx
    .insert(variantTable)
    .values(
      variants.map((v) => ({
        productId,
        sku: v.sku ?? null,
        barcode: v.barcode,
        size: v.size,
        color: v.color ?? null,
        price: v.price,
        cost: v.cost ?? 0,
        stock: v.stock ?? 0,
      })),
    )
    .returning({ id: variantTable.id, stock: variantTable.stock });
  for (const variant of created)
    if (variant.stock > 0)
      await recordMovement(tx, {
        variantId: variant.id,
        userId,
        type: "INITIAL",
        quantity: variant.stock,
        notes: "Stock inicial",
      });
}

// Atomic: the database adds the change to whatever the stock is right now,
// so concurrent adjustments and sales never overwrite each other.
async function applyStockChange(tx: Transaction, data: StockInput) {
  if (!Number.isInteger(data.quantityChange) || data.quantityChange === 0)
    throw badRequest("El ajuste debe ser un entero distinto de 0");
  const [updated] = await tx
    .update(variantTable)
    .set({
      stock: sql`${variantTable.stock} + ${data.quantityChange}`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(variantTable.id, data.variantId),
        sql`${variantTable.stock} + ${data.quantityChange} >= 0`,
      ),
    )
    .returning({ stock: variantTable.stock });
  if (!updated) {
    const [exists] = await tx
      .select({ id: variantTable.id })
      .from(variantTable)
      .where(eq(variantTable.id, data.variantId));
    if (!exists) throw notFound("Variante no encontrada");
    throw conflict("El stock no puede quedar negativo");
  }
  await tx.insert(schema.inventoryAdjustments).values({
    variantId: data.variantId,
    userId: data.userId ?? null,
    quantityChange: data.quantityChange,
    reason: data.reason ?? null,
  });
  await recordMovement(tx, {
    variantId: data.variantId,
    userId: data.userId,
    type: "ADJUSTMENT",
    quantity: data.quantityChange,
    notes: data.reason?.trim() || "Ajuste de stock",
  });
  return updated.stock;
}

// Variants with an id are edited (never their stock), new ones are created,
// and the ones left out are deactivated so past sales keep their reference.
async function syncVariants(
  tx: Transaction,
  productId: number,
  variants: VariantInput[],
  userId?: number,
) {
  const current = await tx
    .select({ id: variantTable.id })
    .from(variantTable)
    .where(eq(variantTable.productId, productId));
  const owned = new Set(current.map((v) => v.id));
  const kept: number[] = [];
  for (const v of variants.filter((v) => v.id !== undefined)) {
    if (!owned.has(v.id!))
      throw badRequest(`La variante ${v.id} no pertenece a este producto`);
    kept.push(v.id!);
    await tx
      .update(variantTable)
      .set({
        barcode: v.barcode,
        size: v.size,
        price: v.price,
        sku: v.sku ?? null,
        color: v.color ?? null,
        ...(v.cost !== undefined ? { cost: v.cost } : {}),
        active: true,
        updatedAt: new Date(),
      })
      .where(eq(variantTable.id, v.id!));
  }
  await tx
    .update(variantTable)
    .set({ active: false, updatedAt: new Date() })
    .where(
      kept.length
        ? and(
            eq(variantTable.productId, productId),
            notInArray(variantTable.id, kept),
          )
        : eq(variantTable.productId, productId),
    );
  await insertVariants(
    tx,
    productId,
    variants.filter((v) => v.id === undefined),
    userId,
  );
}

const reportColumns = {
  id: schema.inventoryStockReports.id,
  variantId: schema.inventoryStockReports.variantId,
  productName: schema.inventoryProducts.name,
  size: variantTable.size,
  currentStock: variantTable.stock,
  systemStock: schema.inventoryStockReports.systemStock,
  countedStock: schema.inventoryStockReports.countedStock,
  reason: schema.inventoryStockReports.reason,
  note: schema.inventoryStockReports.note,
  status: schema.inventoryStockReports.status,
  reportedBy: schema.inventoryStockReports.reportedBy,
  reportedByName: reporter.fullName,
  reviewedBy: schema.inventoryStockReports.reviewedBy,
  reviewedByName: reviewer.fullName,
  reviewedAt: schema.inventoryStockReports.reviewedAt,
  reviewNote: schema.inventoryStockReports.reviewNote,
  createdAt: schema.inventoryStockReports.createdAt,
};

export const inventoryService = {
  // Two queries no matter how many products there are.
  getInventory: async (db: DB) => {
    const products = await db
      .select({
        id: schema.inventoryProducts.id,
        name: schema.inventoryProducts.name,
        description: schema.inventoryProducts.description,
        originId: schema.inventoryProducts.originId,
        originName: schema.inventoryOrigins.name,
        categoryId: schema.inventoryProducts.categoryId,
        // Name from the categories table; the old text column only as fallback.
        category: sql<
          string | null
        >`COALESCE(${schema.inventoryCategories.name}, ${schema.inventoryProducts.category})`,
        imageUrl: schema.inventoryProducts.imageUrl,
        createdAt: schema.inventoryProducts.createdAt,
      })
      .from(schema.inventoryProducts)
      .leftJoin(
        schema.inventoryOrigins,
        eq(schema.inventoryProducts.originId, schema.inventoryOrigins.id),
      )
      .leftJoin(
        schema.inventoryCategories,
        eq(schema.inventoryProducts.categoryId, schema.inventoryCategories.id),
      )
      .where(isNull(schema.inventoryProducts.deletedAt))
      .orderBy(desc(schema.inventoryProducts.createdAt));
    if (!products.length) return [];
    const variants = await db
      .select()
      .from(variantTable)
      .where(
        and(
          inArray(
            variantTable.productId,
            products.map((p) => p.id),
          ),
          eq(variantTable.active, true),
        ),
      )
      .orderBy(variantTable.id);
    const byProduct = new Map<number, (typeof variants)[number][]>();
    for (const v of variants)
      byProduct.set(v.productId, [...(byProduct.get(v.productId) ?? []), v]);
    return products.map((p) => {
      const own = byProduct.get(p.id) ?? [];
      return {
        ...p,
        totalStock: own.reduce((sum, v) => sum + v.stock, 0),
        variants: own,
      };
    });
  },

  createProduct: async (db: DB, data: ProductInput, userId?: number) => {
    await catalogService.assertUsable(db, "categories", data.categoryId);
    await catalogService.assertUsable(db, "origins", data.originId);
    return db.transaction(async (tx) => {
      const [product] = await tx
        .insert(schema.inventoryProducts)
        .values({
          name: data.name,
          description: data.description ?? null,
          originId: data.originId ?? null,
          categoryId: data.categoryId ?? null,
          imageUrl: data.imageUrl ?? null,
        })
        .returning();
      await insertVariants(tx, product.id, data.variants ?? [], userId);
      return { success: true, productId: product.id };
    });
  },

  adjustStock: async (db: DB, data: StockInput) => {
    return db.transaction(async (tx) => ({
      success: true,
      newStock: await applyStockChange(tx, data),
    }));
  },

  updateProduct: async (
    db: DB,
    id: number,
    data: ProductUpdate,
    userId?: number,
  ) => {
    const [current] = await db
      .select({
        categoryId: schema.inventoryProducts.categoryId,
        originId: schema.inventoryProducts.originId,
      })
      .from(schema.inventoryProducts)
      .where(eq(schema.inventoryProducts.id, id));
    // A product may keep an archived category it already had, but not get one.
    await catalogService.assertUsable(
      db,
      "categories",
      data.categoryId,
      current?.categoryId,
    );
    await catalogService.assertUsable(
      db,
      "origins",
      data.originId,
      current?.originId,
    );
    return db.transaction(async (tx) => {
      const [product] = await tx
        .update(schema.inventoryProducts)
        .set({
          ...(data.name !== undefined && { name: data.name }),
          ...(data.description !== undefined && {
            description: data.description,
          }),
          ...(data.originId !== undefined && { originId: data.originId }),
          ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
          ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.inventoryProducts.id, id),
            isNull(schema.inventoryProducts.deletedAt),
          ),
        )
        .returning();
      if (!product) throw notFound("Producto no encontrado");
      if (data.variants) await syncVariants(tx, id, data.variants, userId);
      return product;
    });
  },

  deleteProduct: async (db: DB, id: number) => {
    const [product] = await db
      .update(schema.inventoryProducts)
      .set({ deletedAt: new Date() })
      .where(
        and(
          eq(schema.inventoryProducts.id, id),
          isNull(schema.inventoryProducts.deletedAt),
        ),
      )
      .returning({ id: schema.inventoryProducts.id });
    if (!product) throw notFound("Producto no encontrado");
    return product;
  },

  // A seller's count; the stock does not change until an admin approves it.
  createReport: async (db: DB, data: ReportInput) => {
    const [variant] = await db
      .select({ stock: variantTable.stock })
      .from(variantTable)
      .where(
        and(eq(variantTable.id, data.variantId), eq(variantTable.active, true)),
      );
    if (!variant) throw notFound("Variante no encontrada");
    if (variant.stock === data.countedStock)
      throw badRequest("El conteo coincide con el sistema; no hay diferencia");
    const [report] = await db
      .insert(schema.inventoryStockReports)
      .values({
        variantId: data.variantId,
        reportedBy: data.reportedBy,
        systemStock: variant.stock,
        countedStock: data.countedStock,
        reason: data.reason,
        note: data.note ?? null,
      })
      .returning();
    return report;
  },

  getReports: async (
    db: DB,
    filter: {
      status?: "pending" | "approved" | "rejected";
      reportedBy?: number;
    },
  ) => {
    return db
      .select(reportColumns)
      .from(schema.inventoryStockReports)
      .innerJoin(
        variantTable,
        eq(schema.inventoryStockReports.variantId, variantTable.id),
      )
      .innerJoin(
        schema.inventoryProducts,
        eq(variantTable.productId, schema.inventoryProducts.id),
      )
      .innerJoin(
        reporter,
        eq(reporter.id, schema.inventoryStockReports.reportedBy),
      )
      .leftJoin(
        reviewer,
        eq(reviewer.id, schema.inventoryStockReports.reviewedBy),
      )
      .where(
        and(
          filter.status
            ? eq(schema.inventoryStockReports.status, filter.status)
            : undefined,
          filter.reportedBy
            ? eq(schema.inventoryStockReports.reportedBy, filter.reportedBy)
            : undefined,
        ),
      )
      .orderBy(desc(schema.inventoryStockReports.createdAt))
      .limit(200);
  },

  // Approving applies the difference the seller saw (counted − system at the
  // time of the report) on top of the current stock, so sales made since the
  // report are not undone.
  reviewReport: async (
    db: DB,
    data: {
      reportId: number;
      reviewerId: number;
      action: "approve" | "reject";
      note?: string;
    },
  ) => {
    return db.transaction(async (tx) => {
      const [report] = await tx
        .select({
          report: schema.inventoryStockReports,
          reporterName: schema.coreUsers.fullName,
        })
        .from(schema.inventoryStockReports)
        .innerJoin(
          schema.coreUsers,
          eq(schema.coreUsers.id, schema.inventoryStockReports.reportedBy),
        )
        .where(eq(schema.inventoryStockReports.id, data.reportId))
        .for("update", { of: schema.inventoryStockReports });
      if (!report) throw notFound("Reporte no encontrado");
      if (report.report.status !== "pending")
        throw conflict("El reporte ya fue revisado");
      const delta = report.report.countedStock - report.report.systemStock;
      let newStock: number | undefined;
      if (data.action === "approve")
        newStock = await applyStockChange(tx, {
          variantId: report.report.variantId,
          userId: data.reviewerId,
          quantityChange: delta,
          reason: `Reporte #${report.report.id} de ${report.reporterName}: ${report.report.reason}`,
        });
      const [updated] = await tx
        .update(schema.inventoryStockReports)
        .set({
          status: data.action === "approve" ? "approved" : "rejected",
          reviewedBy: data.reviewerId,
          reviewedAt: new Date(),
          reviewNote: data.note ?? null,
        })
        .where(eq(schema.inventoryStockReports.id, data.reportId))
        .returning();
      return { report: updated, newStock };
    });
  },
};
