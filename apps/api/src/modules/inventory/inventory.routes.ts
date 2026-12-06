import { Elysia, t } from "elysia";
import { audit } from "../../core/audit";
import type { AuthGuard } from "../../core/auth.guard";
import { defaultClientIp } from "../../core/client-ip";
import { AppError, badRequest } from "../../core/errors";
import { detectImage, MAX_IMAGE_BYTES } from "../../core/image";
import { buildObjectKey, storage, type Storage } from "../../core/storage";
import { db, type DB } from "../../db/connection";
import { catalogService, type CatalogKind } from "./catalog.service";
import { inventoryService } from "./inventory.service";

const text = (maxLength: number) => t.String({ maxLength });
const nullableText = (maxLength: number) =>
  t.Optional(t.Union([t.String({ maxLength }), t.Null()]));
const price = t.Number({ minimum: 0, maximum: 1_000_000 });
const idParams = t.Object({ id: t.Integer({ minimum: 1 }) });

const variantBody = t.Object({
  id: t.Optional(t.Integer({ minimum: 1 })),
  barcode: t.String({ minLength: 1, maxLength: 64 }),
  size: t.String({ minLength: 1, maxLength: 20 }),
  price,
  cost: t.Optional(price),
  sku: nullableText(64),
  color: nullableText(40),
  stock: t.Optional(t.Integer({ minimum: 0, maximum: 100_000 })),
});
const productFields = {
  description: nullableText(1000),
  originId: t.Optional(t.Union([t.Integer({ minimum: 1 }), t.Null()])),
  categoryId: t.Optional(t.Union([t.Integer({ minimum: 1 }), t.Null()])),
  // A key returned by /upload-image, or the data: URL older products kept.
  imageUrl: t.Optional(
    t.Union([
      t.String({ pattern: "^products/[0-9a-f-]{36}\\.(jpg|png|webp)$" }),
      t.String({
        pattern: "^data:image/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$",
        maxLength: 3_000_000,
      }),
      t.Null(),
    ]),
  ),
  variants: t.Optional(t.Array(variantBody, { maxItems: 50 })),
};
const productBody = t.Object({
  name: t.String({ minLength: 1, maxLength: 150 }),
  ...productFields,
});
const productUpdateBody = t.Object({
  name: t.Optional(t.String({ minLength: 1, maxLength: 150 })),
  ...productFields,
});
const reportStatus = t.Union([
  t.Literal("pending"),
  t.Literal("approved"),
  t.Literal("rejected"),
]);

const catalogQuery = t.Object({ all: t.Optional(t.String()) });
const catalogName = t.String({ minLength: 1, maxLength: 60 });

// Anyone signed in reads the list; creating, renaming, archiving and merging
// is for admins only.
function catalogRoutes(kind: CatalogKind, guard: AuthGuard, database: DB) {
  const entity = kind === "categories" ? "category" : "origin";
  return new Elysia({ prefix: `/${kind}` })
    .use(guard)
    .get(
      "/",
      ({ query }) => catalogService.list(database, kind, query.all === "true"),
      { requireAuth: true, query: catalogQuery },
    )
    .guard({ requireAdmin: true }, (app) =>
      app
        .post(
          "/",
          async ({ body, authUser, request, server }) => {
            const created = await catalogService.create(
              database,
              kind,
              body.name,
            );
            await audit(database, {
              actorId: Number(authUser.id),
              action: `${entity}.create`,
              entity,
              entityId: created.id,
              data: { name: created.name },
              ip: defaultClientIp(request, server),
            });
            return created;
          },
          { body: t.Object({ name: catalogName }) },
        )
        .patch(
          "/:id",
          async ({ params, body, authUser, request, server }) => {
            const updated = await catalogService.update(
              database,
              kind,
              params.id,
              body,
            );
            await audit(database, {
              actorId: Number(authUser.id),
              action: `${entity}.update`,
              entity,
              entityId: params.id,
              data: body,
              ip: defaultClientIp(request, server),
            });
            return updated;
          },
          {
            params: idParams,
            body: t.Object({
              name: t.Optional(catalogName),
              active: t.Optional(t.Boolean()),
            }),
          },
        )
        .post(
          "/:id/merge",
          async ({ params, body, authUser, request, server }) => {
            const result = await catalogService.merge(
              database,
              kind,
              params.id,
              body.targetId,
            );
            await audit(database, {
              actorId: Number(authUser.id),
              action: `${entity}.merge`,
              entity,
              entityId: params.id,
              data: { ...result, targetId: body.targetId },
              ip: defaultClientIp(request, server),
            });
            return result;
          },
          {
            params: idParams,
            body: t.Object({ targetId: t.Integer({ minimum: 1 }) }),
          },
        ),
    );
}

async function uploadImage(objectStorage: Storage, file: unknown) {
  if (!(file instanceof Blob)) throw badRequest("Archivo no encontrado");
  // Checked before reading the body into memory.
  if (file.size > MAX_IMAGE_BYTES)
    throw new AppError(413, "La imagen no puede superar 2 MB");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = detectImage(bytes);
  if (!image) throw badRequest("Solo se aceptan imágenes JPG, PNG o WEBP");
  const key = buildObjectKey("products", `image.${image.extension}`);
  await objectStorage.putObject(key, bytes, image.type);
  return { imageUrl: key };
}

export function createInventoryRoutes(
  guard: AuthGuard,
  database: DB = db,
  objectStorage: Storage = storage,
) {
  return (
    new Elysia({ prefix: "/inventory" })
      .use(guard)
      // Reading stock and reporting differences is for everyone.
      .guard({ requireAuth: true }, (app) =>
        app
          .get("/", () => inventoryService.getInventory(database))
          .get(
            "/reports",
            ({ query, authUser }) =>
              inventoryService.getReports(database, {
                status: query.status,
                reportedBy:
                  authUser.role === "admin" ? undefined : Number(authUser.id),
              }),
            { query: t.Object({ status: t.Optional(reportStatus) }) },
          )
          .post(
            "/reports",
            async ({ body, authUser, request, server }) => {
              const report = await inventoryService.createReport(database, {
                ...body,
                reportedBy: Number(authUser.id),
              });
              await audit(database, {
                actorId: Number(authUser.id),
                action: "stock_report.create",
                entity: "variant",
                entityId: body.variantId,
                data: {
                  reportId: report.id,
                  systemStock: report.systemStock,
                  countedStock: report.countedStock,
                  reason: body.reason,
                },
                ip: defaultClientIp(request, server),
              });
              return report;
            },
            {
              body: t.Object({
                variantId: t.Integer({ minimum: 1 }),
                countedStock: t.Integer({ minimum: 0, maximum: 100_000 }),
                reason: t.String({ minLength: 1, maxLength: 80 }),
                note: t.Optional(text(500)),
              }),
            },
          ),
      )
      // Each catalogue keeps all its methods in one instance; splitting the
      // same path across instances makes Elysia's router answer 404.
      .use(catalogRoutes("categories", guard, database))
      .use(catalogRoutes("origins", guard, database))
      // Changing the catalogue or the stock is for admins only.
      .guard({ requireAdmin: true }, (app) =>
        app
          .post(
            "/upload-image",
            ({ body }) => uploadImage(objectStorage, body.file),
            { body: t.Object({ file: t.Any() }) },
          )
          .post(
            "/",
            async ({ body, authUser, request, server }) => {
              const result = await inventoryService.createProduct(
                database,
                body,
                Number(authUser.id),
              );
              await audit(database, {
                actorId: Number(authUser.id),
                action: "product.create",
                entity: "product",
                entityId: result.productId,
                data: { name: body.name },
                ip: defaultClientIp(request, server),
              });
              return result;
            },
            { body: productBody },
          )
          .post(
            "/adjust-stock",
            async ({ body, authUser, request, server }) => {
              const result = await inventoryService.adjustStock(database, {
                ...body,
                userId: Number(authUser.id),
              });
              await audit(database, {
                actorId: Number(authUser.id),
                action: "stock.adjust",
                entity: "variant",
                entityId: body.variantId,
                data: {
                  quantityChange: body.quantityChange,
                  reason: body.reason,
                  newStock: result.newStock,
                },
                ip: defaultClientIp(request, server),
              });
              return result;
            },
            {
              body: t.Object({
                variantId: t.Integer({ minimum: 1 }),
                quantityChange: t.Integer({
                  minimum: -100_000,
                  maximum: 100_000,
                }),
                reason: t.Optional(text(200)),
              }),
            },
          )
          .patch(
            "/reports/:id",
            async ({ params, body, authUser, request, server }) => {
              const result = await inventoryService.reviewReport(database, {
                reportId: params.id,
                reviewerId: Number(authUser.id),
                ...body,
              });
              await audit(database, {
                actorId: Number(authUser.id),
                action: `stock_report.${body.action}`,
                entity: "stock_report",
                entityId: params.id,
                data: { newStock: result.newStock, note: body.note },
                ip: defaultClientIp(request, server),
              });
              return result;
            },
            {
              params: idParams,
              body: t.Object({
                action: t.Union([t.Literal("approve"), t.Literal("reject")]),
                note: t.Optional(text(500)),
              }),
            },
          )
          .put(
            "/:id",
            async ({ params, body, authUser, request, server }) => {
              const product = await inventoryService.updateProduct(
                database,
                params.id,
                body,
                Number(authUser.id),
              );
              await audit(database, {
                actorId: Number(authUser.id),
                action: "product.update",
                entity: "product",
                entityId: params.id,
                data: { fields: Object.keys(body) },
                ip: defaultClientIp(request, server),
              });
              return product;
            },
            { params: idParams, body: productUpdateBody },
          )
          .delete(
            "/:id",
            async ({ params, authUser, request, server }) => {
              const product = await inventoryService.deleteProduct(
                database,
                params.id,
              );
              await audit(database, {
                actorId: Number(authUser.id),
                action: "product.delete",
                entity: "product",
                entityId: params.id,
                ip: defaultClientIp(request, server),
              });
              return product;
            },
            { params: idParams },
          ),
      )
  );
}
