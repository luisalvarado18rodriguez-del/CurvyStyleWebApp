import { Elysia } from "elysia";
import type { AuthGuard } from "../../core/auth.guard";
import { buildObjectKey, storage, type Storage } from "../../core/storage";
import { db, type DB } from "../../db/connection";
import { inventoryService } from "./inventory.service";

type ProductInput = Parameters<typeof inventoryService.createProduct>[1];
type ProductUpdate = Parameters<typeof inventoryService.updateProduct>[2];
type StockInput = Parameters<typeof inventoryService.adjustStock>[1];

export function createInventoryRoutes(
  guard: AuthGuard,
  database: DB = db,
  objectStorage: Storage = storage,
) {
  return new Elysia({ prefix: "/inventory" })
    .use(guard)
    .guard({ requireAuth: true }, (app) =>
      app
        .get("/", () => inventoryService.getInventory(database))
        .get("/origins", () => inventoryService.getOrigins(database))
        .post("/upload-image", async ({ body, status }) => {
          try {
            const file = (body as { file?: File }).file;
            if (!file) throw new Error("Archivo no encontrado");
            const key = buildObjectKey("products", file.name);
            await objectStorage.putObject(
              key,
              await file.arrayBuffer(),
              file.type,
            );
            return { imageUrl: key };
          } catch (error: unknown) {
            const message =
              error instanceof Error ? error.message : String(error);
            return status(500, { error: message });
          }
        })
        .post("/", ({ body }) =>
          inventoryService.createProduct(database, body as ProductInput),
        )
        .post("/adjust-stock", ({ body, authUser }) =>
          inventoryService.adjustStock(database, {
            ...(body as StockInput),
            userId: Number(authUser.id),
          }),
        )
        .put("/:id", ({ params, body }) =>
          inventoryService.updateProduct(
            database,
            params.id,
            body as ProductUpdate,
          ),
        )
        .delete("/:id", ({ params }) =>
          inventoryService.deleteProduct(database, params.id),
        ),
    );
}
