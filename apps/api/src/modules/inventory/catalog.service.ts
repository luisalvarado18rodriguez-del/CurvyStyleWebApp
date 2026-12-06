import { and, asc, count, eq, isNull, ne, sql } from "drizzle-orm";
import { badRequest, conflict, notFound } from "../../core/errors";
import type { DB } from "../../db/connection";
import * as schema from "../../db/schema";

// Categories and origins are master data with the same rules: unique names
// (ignoring case), renamed in one place, archived instead of deleted, and
// merged when two of them mean the same thing.
const catalogs = {
  categories: {
    table: schema.inventoryCategories,
    productColumn: schema.inventoryProducts.categoryId,
    productField: "categoryId",
    label: "categoría",
  },
  origins: {
    table: schema.inventoryOrigins,
    productColumn: schema.inventoryProducts.originId,
    productField: "originId",
    label: "procedencia",
  },
} as const;
export type CatalogKind = keyof typeof catalogs;

const cleanName = (name: string) => name.trim().replace(/\s+/g, " ");

async function findByName(
  db: DB,
  kind: CatalogKind,
  name: string,
  exceptId?: number,
) {
  const { table } = catalogs[kind];
  const [row] = await db
    .select({ id: table.id, name: table.name, active: table.active })
    .from(table)
    .where(
      and(
        sql`lower(${table.name}) = lower(${name})`,
        exceptId ? ne(table.id, exceptId) : undefined,
      ),
    );
  return row ?? null;
}

async function getOne(db: DB, kind: CatalogKind, id: number) {
  const { table, label } = catalogs[kind];
  const [row] = await db
    .select({ id: table.id, name: table.name, active: table.active })
    .from(table)
    .where(eq(table.id, id));
  if (!row) throw notFound(`No existe esa ${label}`);
  return row;
}

export const catalogService = {
  // Active entries for pickers; with includeArchived, every entry plus how
  // many (non-deleted) products use it, for the management screen.
  list: async (db: DB, kind: CatalogKind, includeArchived = false) => {
    const { table, productColumn } = catalogs[kind];
    return db
      .select({
        id: table.id,
        name: table.name,
        active: table.active,
        products: count(schema.inventoryProducts.id),
      })
      .from(table)
      .leftJoin(
        schema.inventoryProducts,
        and(
          eq(productColumn, table.id),
          isNull(schema.inventoryProducts.deletedAt),
        ),
      )
      .where(includeArchived ? undefined : eq(table.active, true))
      .groupBy(table.id)
      .orderBy(asc(table.name));
  },

  create: async (db: DB, kind: CatalogKind, rawName: string) => {
    const { table, label } = catalogs[kind];
    const name = cleanName(rawName);
    if (!name) throw badRequest(`Escribe el nombre de la ${label}`);
    const existing = await findByName(db, kind, name);
    if (existing)
      throw conflict(
        existing.active
          ? `Ya existe la ${label} "${existing.name}"`
          : `"${existing.name}" ya existe pero está archivada; reactívala`,
      );
    const [created] = await db
      .insert(table)
      .values({ name })
      .returning({ id: table.id, name: table.name, active: table.active });
    return created;
  },

  // Renaming fixes the name everywhere at once, since products store the id.
  update: async (
    db: DB,
    kind: CatalogKind,
    id: number,
    changes: { name?: string; active?: boolean },
  ) => {
    const { table, label } = catalogs[kind];
    await getOne(db, kind, id);
    const name =
      changes.name === undefined ? undefined : cleanName(changes.name);
    if (name !== undefined) {
      if (!name) throw badRequest(`Escribe el nombre de la ${label}`);
      const clash = await findByName(db, kind, name, id);
      if (clash)
        throw conflict(
          `Ya existe "${clash.name}". Si son la misma ${label}, usa Fusionar.`,
        );
    }
    const [updated] = await db
      .update(table)
      .set({
        ...(name !== undefined && { name }),
        ...(changes.active !== undefined && { active: changes.active }),
      })
      .where(eq(table.id, id))
      .returning({ id: table.id, name: table.name, active: table.active });
    return updated;
  },

  // Moves every product of `sourceId` to `targetId` and archives the source.
  merge: async (
    db: DB,
    kind: CatalogKind,
    sourceId: number,
    targetId: number,
  ) => {
    const { table, productColumn, productField, label } = catalogs[kind];
    if (sourceId === targetId)
      throw badRequest(`Elige otra ${label} para fusionar`);
    const source = await getOne(db, kind, sourceId);
    const target = await getOne(db, kind, targetId);
    if (!target.active)
      throw badRequest(`"${target.name}" está archivada; reactívala primero`);
    return db.transaction(async (tx) => {
      const moved = await tx
        .update(schema.inventoryProducts)
        .set({ [productField]: targetId, updatedAt: new Date() })
        .where(eq(productColumn, sourceId))
        .returning({ id: schema.inventoryProducts.id });
      await tx
        .update(table)
        .set({ active: false })
        .where(eq(table.id, sourceId));
      return { moved: moved.length, source: source.name, target: target.name };
    });
  },

  // Products may only be given an active entry (or keep the one they have).
  assertUsable: async (
    db: Pick<DB, "select">,
    kind: CatalogKind,
    id: number | null | undefined,
    currentId?: number | null,
  ) => {
    if (id == null || id === currentId) return;
    const { table, label } = catalogs[kind];
    const [row] = await db
      .select({ active: table.active })
      .from(table)
      .where(eq(table.id, id));
    if (!row) throw badRequest(`No existe esa ${label}`);
    if (!row.active) throw badRequest(`Esa ${label} está archivada`);
  },
};
