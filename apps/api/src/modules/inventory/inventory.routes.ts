import { Elysia, t } from "elysia";
import type { AuthGuard } from "../../core/auth.guard";
import { AppError, badRequest } from "../../core/errors";
import { detectImage, MAX_IMAGE_BYTES } from "../../core/image";
import { buildObjectKey, storage, type Storage } from "../../core/storage";
import { db, type DB } from "../../db/connection";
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
  category: nullableText(80),
  imageUrl: nullableText(300),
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
          .get("/origins", () => inventoryService.getOrigins(database))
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
            ({ body, authUser }) =>
              inventoryService.createReport(database, {
                ...body,
                reportedBy: Number(authUser.id),
              }),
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
            ({ body, authUser }) =>
              inventoryService.createProduct(
                database,
                body,
                Number(authUser.id),
              ),
            { body: productBody },
          )
          .post(
            "/adjust-stock",
            ({ body, authUser }) =>
              inventoryService.adjustStock(database, {
                ...body,
                userId: Number(authUser.id),
              }),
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
            ({ params, body, authUser }) =>
              inventoryService.reviewReport(database, {
                reportId: params.id,
                reviewerId: Number(authUser.id),
                ...body,
              }),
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
            ({ params, body, authUser }) =>
              inventoryService.updateProduct(
                database,
                params.id,
                body,
                Number(authUser.id),
              ),
            { params: idParams, body: productUpdateBody },
          )
          .delete(
            "/:id",
            ({ params }) => inventoryService.deleteProduct(database, params.id),
            { params: idParams },
          ),
      )
  );
}
