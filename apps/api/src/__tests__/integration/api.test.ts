import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import * as schema from "../../db/schema";
import { InMemoryCache } from "../../core/redis";
import type { Storage } from "../../core/storage";
import { createApp } from "../../index";
import { salesService } from "../../modules/sales/sales.service";
import {
  applySchema,
  applySeed,
  clearData,
  disposeTestDb,
  getDb,
  insertTestSession,
  insertTestUser,
  insertTestUserWithPassword,
  insertTestVariant,
} from "../helpers/db";
import { cachedBearer } from "../helpers/auth";

const objects = new Map<string, { body: Uint8Array; contentType: string }>();
const fakeStorage: Storage = {
  putObject: async (key, data, contentType) => {
    objects.set(key, {
      body: new Uint8Array(await new Blob([data]).arrayBuffer()),
      contentType,
    });
  },
  getObject: async (key) => objects.get(key) ?? null,
  deleteObject: async (key) => {
    objects.delete(key);
  },
  presignGetUrl: (key) => `https://example.test/${key}`,
};

let handle: (request: Request) => Promise<Response>;
const request = (path: string, init: RequestInit = {}) =>
  handle(new Request(`http://localhost${path}`, init));
const jsonRequest = (
  path: string,
  method: string,
  body: unknown,
  headers: Record<string, string> = {},
) =>
  request(path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
const memoryCache = new InMemoryCache();
// The 8-byte PNG signature plus a little payload.
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
]);
const bearer = (role: "admin" | "seller") => cachedBearer(memoryCache, role);
const protectedGet = async (path: string) =>
  request(path, { headers: await bearer("admin") });
const protectedJson = async (path: string, method: string, body: unknown) =>
  jsonRequest(path, method, body, await bearer("admin"));
const jsonAs = async (
  userId: number,
  path: string,
  method: string,
  body: unknown,
) =>
  jsonRequest(
    path,
    method,
    body,
    await cachedBearer(memoryCache, "admin", { id: userId }),
  );

beforeAll(async () => {
  await applySchema();
  await applySeed();
  const testApp = createApp(getDb(), fakeStorage, memoryCache);
  handle = (incoming) => testApp.handle(incoming);
}, 30000);
afterEach(async () => {
  await clearData();
  await applySeed();
  objects.clear();
}, 30000);
afterAll(disposeTestDb, 30000);

describe("access control", () => {
  it.each([
    "/users",
    "/inventory",
    "/sales/payment-methods",
    "/finance/sessions",
    "/history/movements",
  ])("rejects %s without a token", async (path) => {
    expect((await request(path)).status).toBe(401);
  });

  it("lets sellers read inventory but not manage users", async () => {
    const headers = await bearer("seller");
    expect((await request("/inventory", { headers })).status).toBe(200);
    expect((await request("/users", { headers })).status).toBe(403);
  });

  it("filters the movement history by day on the server", async () => {
    const { variant } = await insertTestVariant(3);
    await getDb()
      .insert(schema.inventoryStockMovements)
      .values({ variantId: variant.id, type: "INITIAL", quantity: 3 });
    const today = new Date().toLocaleDateString("en-CA");
    const todays = (await (
      await protectedGet(`/history/movements?from=${today}&to=${today}`)
    ).json()) as any[];
    expect(todays.length).toBeGreaterThan(0);
    const longAgo = (await (
      await protectedGet("/history/movements?from=2000-01-01&to=2000-01-31")
    ).json()) as any[];
    expect(longAgo).toEqual([]);
  });

  it("keeps the movement history for admins only", async () => {
    expect(
      (await request("/history/movements", { headers: await bearer("seller") }))
        .status,
    ).toBe(403);
    expect(
      (await request("/history/movements", { headers: await bearer("admin") }))
        .status,
    ).toBe(200);
  });

  it("rejects registration by sellers and anonymous callers", async () => {
    const body = { email: "x@y.com", password: "Abc12345!" };
    expect((await jsonRequest("/auth/register", "POST", body)).status).toBe(
      401,
    );
    const seller = await bearer("seller");
    expect(
      (await jsonRequest("/auth/register", "POST", body, seller)).status,
    ).toBe(403);
  });

  it("never returns a password hash on register, create, or update", async () => {
    const registered = await protectedJson("/auth/register", "POST", {
      email: "nuevo@y.com",
      password: "Abc12345!",
      full_name: "Nuevo",
    });
    expect(registered.status).toBe(200);
    const registration = (await registered.json()) as {
      user: Record<string, unknown>;
    };
    expect(registration.user).not.toHaveProperty("passwordHash");
    const created = await protectedJson("/users", "POST", {
      email: "otro@y.com",
      password: "Abc12345!",
      fullName: "Otro",
    });
    expect(created.status).toBe(200);
    const user = (await created.json()) as { id: number };
    expect(user).not.toHaveProperty("passwordHash");
    const updated = await protectedJson(`/users/${user.id}`, "PUT", {
      password: "Nueva123!",
    });
    expect(updated.status).toBe(200);
    expect(await updated.json()).not.toHaveProperty("passwordHash");
    const users = await protectedGet("/users");
    expect(await users.text()).not.toContain("passwordHash");
    const login = await jsonRequest("/auth/login", "POST", {
      email: "otro@y.com",
      password: "Nueva123!",
    });
    expect(login.status).toBe(200);
    expect(await login.text()).not.toContain("passwordHash");
  });
});

describe("auth routes", () => {
  it("generates a non-empty password for admins", async () => {
    const response = await protectedGet("/auth/generate-password");
    expect(response.status).toBe(200);
    const data = (await response.json()) as { password: string };
    expect(typeof data.password).toBe("string");
    expect(data.password.length).toBeGreaterThan(0);
  });

  it("registers a user with 200 and a success message", async () => {
    const response = await protectedJson("/auth/register", "POST", {
      email: "nuevo@curvystyle.com",
      password: "Password123!",
      full_name: "Nuevo Usuario",
      role: "seller",
    });
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      message: string;
      user: { id: number };
    };
    expect(data.message).toContain("creado");
    expect(data.user.id).toBeGreaterThan(0);
  });

  it("rejects a missing or duplicate email with 400", async () => {
    const missing = await protectedJson("/auth/register", "POST", {
      password: "Password123!",
      full_name: "Sin Email",
    });
    expect(missing.status).toBe(400);
    expect((await missing.json()) as { message: string }).toHaveProperty(
      "message",
    );
    await insertTestUser({ email: "duplicado@curvystyle.com" });
    const duplicate = await protectedJson("/auth/register", "POST", {
      email: "duplicado@curvystyle.com",
      password: "Password123!",
      full_name: "Duplicado",
    });
    expect(duplicate.status).toBe(400);
    expect(((await duplicate.json()) as { message: string }).message).toContain(
      "registrado",
    );
  });

  it("logs in with a token and user data", async () => {
    await insertTestUserWithPassword("Contraseña123!", {
      email: "login@curvystyle.com",
    });
    const response = await jsonRequest("/auth/login", "POST", {
      email: "login@curvystyle.com",
      password: "Contraseña123!",
    });
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      token: string;
      user: { email: string };
    };
    expect(typeof data.token).toBe("string");
    expect(data.token.split(".")).toHaveLength(3);
    expect(data.user.email).toBe("login@curvystyle.com");
    expect(
      (
        await request("/inventory", {
          headers: { Authorization: `Bearer ${data.token}` },
        })
      ).status,
    ).toBe(200);
  });

  it("returns 401 for wrong password or missing user and 403 for disabled user", async () => {
    await insertTestUserWithPassword("CorrectPass!", {
      email: "wrongpass@curvystyle.com",
    });
    const wrong = await jsonRequest("/auth/login", "POST", {
      email: "wrongpass@curvystyle.com",
      password: "WrongPass!",
    });
    expect(wrong.status).toBe(401);
    const missing = await jsonRequest("/auth/login", "POST", {
      email: "noexiste@curvystyle.com",
      password: "Pass123!",
    });
    expect(missing.status).toBe(401);
    await insertTestUserWithPassword("Pass123!", {
      email: "inactivo@curvystyle.com",
      enable: false,
    });
    const disabled = await jsonRequest("/auth/login", "POST", {
      email: "inactivo@curvystyle.com",
      password: "Pass123!",
    });
    expect(disabled.status).toBe(403);
  });

  it("confirms a valid token without issuing a new one", async () => {
    await insertTestUserWithPassword("Pass123!", {
      email: "verify@curvystyle.com",
    });
    const login = await jsonRequest("/auth/login", "POST", {
      email: "verify@curvystyle.com",
      password: "Pass123!",
    });
    const { token } = (await login.json()) as { token: string };
    const verified = await request("/auth/verify-token", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(verified.status).toBe(200);
    const data = (await verified.json()) as {
      token?: string;
      user: { email: string };
    };
    // Renewal is only through /auth/refresh (M2).
    expect(data.token).toBeUndefined();
    expect(data.user.email).toBe("verify@curvystyle.com");
    expect(
      (
        await request("/auth/verify-token", {
          method: "POST",
          headers: { Authorization: "Bearer invalid.token.here" },
        })
      ).status,
    ).toBe(401);
    expect(
      (await request("/auth/verify-token", { method: "POST" })).status,
    ).toBe(401);
  });
});

describe("user management (M1, B5, B6, B7)", () => {
  const login = async (email: string, password: string) =>
    (await (
      await jsonRequest("/auth/login", "POST", { email, password })
    ).json()) as { token: string };
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  it("edits the user in the URL even if the body carries another id", async () => {
    const admin = await insertTestUser();
    const target = await insertTestUser({
      email: "ana@curvystyle.com",
      role: "seller",
    });
    const response = await jsonAs(admin.id, `/users/${target.id}`, "PUT", {
      id: admin.id,
      fullName: "Ana Editada",
    });
    expect(response.status).toBe(200);
    const [stillAdmin] = await getDb()
      .select()
      .from(schema.coreUsers)
      .where(eq(schema.coreUsers.id, admin.id));
    expect(stillAdmin.fullName).toBe("Test User");
    expect(stillAdmin.role).toBe("admin");
  });

  it("deactivates instead of deleting, even with sales, and ends the sessions", async () => {
    const admin = await insertTestUser();
    await insertTestUserWithPassword("Vendedora1", {
      email: "vende@curvystyle.com",
      role: "seller",
    });
    const session = await login("vende@curvystyle.com", "Vendedora1");
    const [seller] = await getDb()
      .select()
      .from(schema.coreUsers)
      .where(eq(schema.coreUsers.email, "vende@curvystyle.com"));
    await insertTestSession(seller.id, 0);
    const { variant } = await insertTestVariant(5);
    const [method] = await salesService.getPaymentMethods(getDb());
    await salesService.processSale(getDb(), {
      userId: seller.id,
      items: [{ variantId: variant.id, quantity: 1 }],
      payments: [{ methodId: method.id, amount: 50 }],
    });
    const removed = await request(`/users/${seller.id}`, {
      method: "DELETE",
      headers: await cachedBearer(memoryCache, "admin", { id: admin.id }),
    });
    expect(removed.status).toBe(200);
    const [row] = await getDb()
      .select()
      .from(schema.coreUsers)
      .where(eq(schema.coreUsers.id, seller.id));
    expect(row.enable).toBe(false);
    expect(
      (await request("/inventory", { headers: auth(session.token) })).status,
    ).toBe(401);
  });

  it("ends the sessions of a user whose role changes", async () => {
    const admin = await insertTestUser();
    await insertTestUserWithPassword("Vendedora1", {
      email: "rol@curvystyle.com",
      role: "seller",
    });
    const session = await login("rol@curvystyle.com", "Vendedora1");
    const [seller] = await getDb()
      .select()
      .from(schema.coreUsers)
      .where(eq(schema.coreUsers.email, "rol@curvystyle.com"));
    await jsonAs(admin.id, `/users/${seller.id}`, "PUT", { role: "admin" });
    expect(
      (await request("/inventory", { headers: auth(session.token) })).status,
    ).toBe(401);
  });

  it("does not let an admin disable or demote themselves", async () => {
    const admin = await insertTestUser();
    expect(
      (await jsonAs(admin.id, `/users/${admin.id}`, "PUT", { enable: false }))
        .status,
    ).toBe(409);
    expect(
      (await jsonAs(admin.id, `/users/${admin.id}`, "PUT", { role: "seller" }))
        .status,
    ).toBe(409);
  });

  it("lets any user change their own password with the current one", async () => {
    await insertTestUserWithPassword("Vendedora1", {
      email: "yo@curvystyle.com",
      role: "seller",
    });
    const session = await login("yo@curvystyle.com", "Vendedora1");
    const change = (body: unknown) =>
      jsonRequest("/users/me/password", "PUT", body, auth(session.token));
    expect(
      (await change({ currentPassword: "mala", newPassword: "Nueva12345" }))
        .status,
    ).toBe(400);
    expect(
      (await change({ currentPassword: "Vendedora1", newPassword: "corta" }))
        .status,
    ).toBe(400);
    expect(
      (
        await change({
          currentPassword: "Vendedora1",
          newPassword: "Nueva12345",
        })
      ).status,
    ).toBe(200);
    const relogin = await jsonRequest("/auth/login", "POST", {
      email: "yo@curvystyle.com",
      password: "Nueva12345",
    });
    expect(relogin.status).toBe(200);
  });

  it("requires passwords of at least 8 characters", async () => {
    const response = await protectedJson("/users", "POST", {
      email: "corta@curvystyle.com",
      password: "1234567",
      fullName: "Corta",
    });
    expect(response.status).toBe(400);
  });
});

describe("audit log (M10)", () => {
  it("records sensitive actions and only admins can read it", async () => {
    const admin = await insertTestUser();
    await insertTestUserWithPassword("Vendedora1", {
      email: "audit@curvystyle.com",
      role: "seller",
    });
    await jsonRequest("/auth/login", "POST", {
      email: "audit@curvystyle.com",
      password: "mal",
    });
    await jsonRequest("/auth/login", "POST", {
      email: "audit@curvystyle.com",
      password: "Vendedora1",
    });
    const { variant } = await insertTestVariant(5);
    await jsonAs(admin.id, "/inventory/adjust-stock", "POST", {
      variantId: variant.id,
      quantityChange: 2,
      reason: "Reposición",
    });
    const response = await request("/audit", {
      headers: await cachedBearer(memoryCache, "admin", { id: admin.id }),
    });
    expect(response.status).toBe(200);
    const rows = (await response.json()) as { action: string }[];
    expect(rows.map((r) => r.action)).toEqual([
      "stock.adjust",
      "auth.login",
      "auth.login_failed",
    ]);
    const asSeller = await request("/audit", {
      headers: await cachedBearer(memoryCache, "seller"),
    });
    expect(asSeller.status).toBe(403);
  });
});

describe("inventory routes", () => {
  it("lists no products before creation and then includes variants and stock", async () => {
    const empty = await protectedGet("/inventory");
    expect(empty.status).toBe(200);
    expect(await empty.json()).toEqual([]);
    await insertTestVariant(8);
    const response = await protectedGet("/inventory");
    expect(response.status).toBe(200);
    const products = (await response.json()) as {
      totalStock: number;
      variants: unknown[];
    }[];
    expect(products).toHaveLength(1);
    expect(products[0].totalStock).toBe(8);
    expect(products[0].variants).toHaveLength(1);
  });

  it("lists origins", async () => {
    const response = await protectedGet("/inventory/origins");
    if (response.status !== 200) expect(response.status).toBe(200);
    expect(Array.isArray(await response.json())).toBe(true);
  });

  it("creates a product with variants", async () => {
    await insertTestUser();
    const response = await protectedJson("/inventory", "POST", {
      name: "Camiseta Nueva",
      variants: [
        { barcode: "BC-100", size: "M", price: 60, cost: 30, stock: 20 },
      ],
    });
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      success: boolean;
      productId: number;
    };
    expect(data.success).toBe(true);
    expect(data.productId).toBeGreaterThan(0);
  });

  it("updates product fields and soft deletes the product", async () => {
    const { product } = await insertTestVariant();
    const [accesorios] = await getDb()
      .insert(schema.inventoryCategories)
      .values({ name: "Accesorios" })
      .returning();
    const update = await protectedJson(`/inventory/${product.id}`, "PUT", {
      name: "Nombre Modificado",
      categoryId: accesorios.id,
    });
    expect(update.status).toBe(200);
    const data = (await update.json()) as { name: string; categoryId: number };
    expect(data.name).toBe("Nombre Modificado");
    expect(data.categoryId).toBe(accesorios.id);
    const deletion = await request(`/inventory/${product.id}`, {
      method: "DELETE",
      headers: await bearer("admin"),
    });
    expect(deletion.status).toBe(200);
    const listed = await protectedGet("/inventory");
    expect(await listed.json()).toEqual([]);
  });

  it("records the stock adjustment under the token's user", async () => {
    const author = await insertTestUser();
    const other = await insertTestUser({ email: "otra@curvystyle.com" });
    const { variant } = await insertTestVariant(10);
    const response = await jsonAs(
      author.id,
      "/inventory/adjust-stock",
      "POST",
      {
        variantId: variant.id,
        userId: other.id,
        quantityChange: 2,
        reason: "Reposición",
      },
    );
    expect(response.status).toBe(200);
    const [adjustment] = await getDb()
      .select({ userId: schema.inventoryAdjustments.userId })
      .from(schema.inventoryAdjustments)
      .where(eq(schema.inventoryAdjustments.variantId, variant.id));
    expect(adjustment.userId).toBe(author.id);
  });

  it("adjusts stock and reports a missing variant", async () => {
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);
    const response = await protectedJson("/inventory/adjust-stock", "POST", {
      variantId: variant.id,
      userId: user.id,
      quantityChange: 5,
      reason: "Reposición",
    });
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      success: boolean;
      newStock: number;
    };
    expect(data.success).toBe(true);
    expect(data.newStock).toBe(15);
    const missing = await protectedJson("/inventory/adjust-stock", "POST", {
      variantId: 99999,
      quantityChange: 1,
      reason: "Test",
    });
    expect(missing.status).toBeGreaterThanOrEqual(400);
  });

  it("uploads and serves an image with its cache and content headers", async () => {
    const form = new FormData();
    form.set(
      "file",
      new File([PNG_BYTES], "sample.png", {
        type: "image/png",
      }),
    );
    const upload = await request("/inventory/upload-image", {
      method: "POST",
      headers: await bearer("admin"),
      body: form,
    });
    expect(upload.status).toBe(200);
    const { imageUrl } = (await upload.json()) as { imageUrl: string };
    expect(imageUrl).toMatch(/^products\/[0-9a-f-]{36}\.png$/);
    const file = await request(`/files/${imageUrl}`);
    expect(file.status).toBe(200);
    expect(file.headers.get("Content-Type")).toBe("image/png");
    expect(file.headers.get("Cache-Control")).toBe("public, max-age=31536000");
    expect(file.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(PNG_BYTES);
    expect((await request("/files/missing")).status).toBe(404);
  });
});

describe("inventory permissions and reports", () => {
  const sellerHeaders = async (id: number) =>
    cachedBearer(memoryCache, "seller", { id });

  it("rejects every inventory write from a seller", async () => {
    const seller = await insertTestUser({ role: "seller" });
    const { product, variant } = await insertTestVariant(5);
    const headers = await sellerHeaders(seller.id);
    const attempts: [string, string, unknown][] = [
      ["/inventory", "POST", { name: "X" }],
      [`/inventory/${product.id}`, "PUT", { name: "X" }],
      [
        "/inventory/adjust-stock",
        "POST",
        { variantId: variant.id, quantityChange: -2 },
      ],
      ["/inventory/reports/1", "PATCH", { action: "approve" }],
    ];
    for (const [path, method, body] of attempts)
      expect((await jsonRequest(path, method, body, headers)).status).toBe(403);
    const deletion = await request(`/inventory/${product.id}`, {
      method: "DELETE",
      headers,
    });
    expect(deletion.status).toBe(403);
    const form = new FormData();
    form.set("file", new File([PNG_BYTES], "a.png"));
    const upload = await request("/inventory/upload-image", {
      method: "POST",
      headers,
      body: form,
    });
    expect(upload.status).toBe(403);
    const [row] = await getDb()
      .select({ stock: schema.inventoryProductVariants.stock })
      .from(schema.inventoryProductVariants)
      .where(eq(schema.inventoryProductVariants.id, variant.id));
    expect(row.stock).toBe(5);
  });

  it("lets a seller report a difference that an admin approves", async () => {
    const admin = await insertTestUser();
    const seller = await insertTestUser({
      email: "ana@curvystyle.com",
      role: "seller",
    });
    const { variant } = await insertTestVariant(3);
    const created = await jsonRequest(
      "/inventory/reports",
      "POST",
      { variantId: variant.id, countedStock: 2, reason: "No la encuentro" },
      await sellerHeaders(seller.id),
    );
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: number };
    const mine = await request("/inventory/reports", {
      headers: await sellerHeaders(seller.id),
    });
    expect(((await mine.json()) as unknown[]).length).toBe(1);
    const otherSeller = await request("/inventory/reports", {
      headers: await sellerHeaders(admin.id + 100),
    });
    expect(await otherSeller.json()).toEqual([]);
    const approved = await jsonAs(
      admin.id,
      `/inventory/reports/${id}`,
      "PATCH",
      {
        action: "approve",
      },
    );
    expect(approved.status).toBe(200);
    expect(((await approved.json()) as { newStock: number }).newStock).toBe(2);
  });

  it("only accepts real JPG, PNG or WEBP images up to 2 MB", async () => {
    const upload = async (file: File) => {
      const form = new FormData();
      form.set("file", file);
      return request("/inventory/upload-image", {
        method: "POST",
        headers: await bearer("admin"),
        body: form,
      });
    };
    const html = await upload(
      new File(["<script>alert(1)</script>"], "x.png", { type: "image/png" }),
    );
    expect(html.status).toBe(400);
    const big = new Uint8Array(2 * 1024 * 1024 + 1);
    big.set(PNG_BYTES);
    expect((await upload(new File([big], "big.png"))).status).toBe(413);
    const renamed = await upload(
      new File([PNG_BYTES], "x.html", { type: "text/html" }),
    );
    expect(renamed.status).toBe(200);
    const { imageUrl } = (await renamed.json()) as { imageUrl: string };
    expect(imageUrl).toMatch(/\.png$/);
  });

  it("answers 413 when the body is larger than 5 MB", async () => {
    const response = await request("/sales", {
      method: "POST",
      headers: {
        ...(await bearer("admin")),
        "Content-Type": "application/json",
        "Content-Length": String(6 * 1024 * 1024),
      },
      body: "{}",
    });
    expect(response.status).toBe(413);
  });
});

describe("categories and origins (master data)", () => {
  it("lets everyone read them but only admins manage them", async () => {
    const admin = await insertTestUser();
    const seller = await insertTestUser({
      email: "ana@curvystyle.com",
      role: "seller",
    });
    const asSeller = await cachedBearer(memoryCache, "seller", {
      id: seller.id,
    });
    const created = await jsonAs(admin.id, "/inventory/categories", "POST", {
      name: "Vestidos",
    });
    expect(created.status).toBe(200);
    const { id } = (await created.json()) as { id: number };
    const read = await request("/inventory/categories", { headers: asSeller });
    expect(((await read.json()) as { name: string }[])[0].name).toBe(
      "Vestidos",
    );
    for (const [path, method, body] of [
      ["/inventory/categories", "POST", { name: "X" }],
      [`/inventory/categories/${id}`, "PATCH", { active: false }],
      [`/inventory/categories/${id}/merge`, "POST", { targetId: id }],
      ["/inventory/origins", "POST", { name: "X" }],
    ] as const)
      expect((await jsonRequest(path, method, body, asSeller)).status).toBe(
        403,
      );
    const duplicate = await jsonAs(admin.id, "/inventory/categories", "POST", {
      name: "vestidos",
    });
    expect(duplicate.status).toBe(409);
    const archived = await jsonAs(
      admin.id,
      `/inventory/categories/${id}`,
      "PATCH",
      {
        active: false,
      },
    );
    expect(archived.status).toBe(200);
    const all = await request("/inventory/categories?all=true", {
      headers: asSeller,
    });
    expect(((await all.json()) as { active: boolean }[])[0].active).toBe(false);
  });
});

describe("sales routes", () => {
  it("lists three active payment methods", async () => {
    const response = await protectedGet("/sales/payment-methods");
    expect(response.status).toBe(200);
    const methods = (await response.json()) as { id: number; name: string }[];
    expect(Array.isArray(methods)).toBe(true);
    expect(methods).toHaveLength(3);
    expect(methods[0]).toHaveProperty("id");
    expect(methods[0]).toHaveProperty("name");
  });

  it("processes a sale priced by the server and returns its order ID", async () => {
    const user = await insertTestUser();
    await insertTestSession(user.id, 0);
    const { variant } = await insertTestVariant(10);
    const [method] = await salesService.getPaymentMethods(getDb());
    const response = await protectedJson("/sales", "POST", {
      // Extra fields an older client still sends are ignored.
      subtotal: 1,
      total: 1,
      items: [{ variantId: variant.id, quantity: 1, unitPrice: 1 }],
      payments: [{ methodId: method.id, amount: 50 }],
    });
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      success: boolean;
      orderId: number;
      total: number;
    };
    expect(data.success).toBe(true);
    expect(data.orderId).toBeGreaterThan(0);
    expect(data.total).toBe(50);
  });

  it("answers business errors with a readable 4xx and writes nothing", async () => {
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(1);
    const [method] = await salesService.getPaymentMethods(getDb());
    const sale = (quantity: number, amount: number) =>
      protectedJson("/sales", "POST", {
        items: [{ variantId: variant.id, quantity }],
        payments: [{ methodId: method.id, amount }],
      });

    const noCash = await sale(1, 50);
    expect(noCash.status).toBe(409);
    expect(((await noCash.json()) as { message: string }).message).toContain(
      "Abre tu caja",
    );

    await insertTestSession(user.id, 0);
    const negative = await sale(-5, 50);
    expect(negative.status).toBe(400);
    expect(((await negative.json()) as { message: string }).message).toContain(
      "quantity",
    );
    expect((await sale(3, 150)).status).toBe(409);
    expect((await sale(1, 10)).status).toBe(400);
    expect(await getDb().select().from(schema.salesOrders)).toHaveLength(0);
    const unknown = await protectedJson("/sales", "POST", {
      items: [{ variantId: 99999, quantity: 1 }],
      payments: [{ methodId: method.id, amount: 50 }],
    });
    expect(unknown.status).toBe(404);
  });

  it("records the sale under the token's user, ignoring userId in the body", async () => {
    const author = await insertTestUser();
    const other = await insertTestUser({ email: "otra@curvystyle.com" });
    await insertTestSession(author.id, 0);
    await insertTestSession(other.id, 0);
    const { variant } = await insertTestVariant(10);
    const [method] = await salesService.getPaymentMethods(getDb());
    const response = await jsonAs(author.id, "/sales", "POST", {
      userId: other.id,
      items: [{ variantId: variant.id, quantity: 1 }],
      payments: [{ methodId: method.id, amount: 50 }],
    });
    expect(response.status).toBe(200);
    const { orderId } = (await response.json()) as { orderId: number };
    const [order] = await getDb()
      .select({ userId: schema.salesOrders.userId })
      .from(schema.salesOrders)
      .where(eq(schema.salesOrders.id, orderId));
    expect(order.userId).toBe(author.id);
    const [movement] = await getDb()
      .select({ userId: schema.inventoryStockMovements.userId })
      .from(schema.inventoryStockMovements)
      .where(eq(schema.inventoryStockMovements.referenceId, orderId));
    expect(movement.userId).toBe(author.id);
  });

  it("lists sales: a seller only those of her open cash, the admin everyone's", async () => {
    const ana = await insertTestUser({ email: "ana@curvystyle.com" });
    const bea = await insertTestUser({ email: "bea@curvystyle.com" });
    await insertTestSession(ana.id, 0);
    await insertTestSession(bea.id, 0);
    const { variant } = await insertTestVariant(10);
    const [method] = await salesService.getPaymentMethods(getDb());
    for (const seller of [ana, bea]) {
      const sale = await jsonAs(seller.id, "/sales", "POST", {
        items: [{ variantId: variant.id, quantity: 1 }],
        payments: [{ methodId: method.id, amount: 50 }],
      });
      expect(sale.status).toBe(200);
    }
    const asSeller = async (id: number, path: string) =>
      request(path, {
        headers: await cachedBearer(memoryCache, "seller", { id }),
      });

    const own = (await (
      await asSeller(ana.id, `/sales/orders?userId=${bea.id}`)
    ).json()) as any[];
    expect(own).toHaveLength(1);
    expect(own[0].userId).toBe(ana.id);
    // Proof of the sale without amounts (blind cash count).
    expect(own[0].items[0]).toMatchObject({ quantity: 1 });
    expect(own[0].items[0].unitPrice).toBeUndefined();
    expect(own[0].total).toBeUndefined();
    expect(own[0].payments[0].amount).toBeUndefined();
    const summary = (await (
      await asSeller(ana.id, "/sales/summary")
    ).json()) as any;
    expect(summary.today).toEqual({ orders: 1, units: 1 });
    expect(summary.cashSession.expectedBalance).toBeUndefined();

    const all = (await (await protectedGet("/sales/orders")).json()) as any[];
    expect(all[0].total).toBe(50);
    expect(all.map((o) => o.userId).sort()).toEqual([ana.id, bea.id].sort());
    const onlyBea = (await (
      await protectedGet(`/sales/orders?userId=${bea.id}`)
    ).json()) as any[];
    expect(onlyBea.map((o) => o.userId)).toEqual([bea.id]);

    const badRange = await protectedGet(
      "/sales/orders?from=2026-12-10&to=2026-12-01",
    );
    expect(badRange.status).toBe(400);
    const tooLong = await protectedGet(
      "/sales/orders?from=2026-01-01&to=2026-12-31",
    );
    expect(tooLong.status).toBe(400);

    // Once her cash is closed the seller's list is empty again.
    await getDb()
      .update(schema.financeCashSessions)
      .set({ status: "closed", closedAt: new Date() })
      .where(eq(schema.financeCashSessions.userId, ana.id));
    const afterClose = (await (
      await asSeller(ana.id, "/sales/orders")
    ).json()) as any[];
    expect(afterClose).toEqual([]);
  });
});

describe("finance routes", () => {
  it("filters the sessions by seller and by the day they were opened", async () => {
    const ana = await insertTestUser({ email: "caja-ana@curvystyle.com" });
    const bea = await insertTestUser({ email: "caja-bea@curvystyle.com" });
    await insertTestSession(ana.id, 0);
    await insertTestSession(bea.id, 0);
    const today = new Date().toLocaleDateString("en-CA");
    const onlyAna = (await (
      await protectedGet(
        `/finance/sessions?userId=${ana.id}&from=${today}&to=${today}`,
      )
    ).json()) as any[];
    expect(onlyAna.map((s) => s.userId)).toEqual([ana.id]);
    const longAgo = (await (
      await protectedGet("/finance/sessions?from=2000-01-01&to=2000-01-02")
    ).json()) as any[];
    expect(longAgo).toEqual([]);
    expect(
      (await protectedGet("/finance/sessions?from=2026-12-10&to=2026-12-01"))
        .status,
    ).toBe(400);
  });

  it("keeps the cash count blind for sellers and open for admins", async () => {
    const seller = await insertTestUser({ email: "ciega@curvystyle.com" });
    const session = await insertTestSession(seller.id, 100);
    const headers = await cachedBearer(memoryCache, "seller", {
      id: seller.id,
    });
    const active = (await (
      await request("/finance/sessions/active", { headers })
    ).json()) as any;
    expect(active.session.id).toBe(session.id);
    expect(active.session.expectedBalance).toBeUndefined();
    const detail = (await (
      await request(`/finance/sessions/${session.id}`, { headers })
    ).json()) as any;
    expect(detail.totals).toBeUndefined();
    expect(detail.session.expectedBalance).toBeUndefined();
    const count = await jsonRequest(
      "/finance/reconciliations",
      "POST",
      {
        sessionId: session.id,
        countedCash: 90,
        countedYape: 0,
        countedCard: 0,
      },
      headers,
    );
    const result = (await count.json()) as any;
    expect(result.success).toBe(true);
    expect(result.difference).toBeUndefined();
    expect(result.system).toBeUndefined();
    const closed = (await (
      await jsonRequest(
        `/finance/sessions/${session.id}/close`,
        "PATCH",
        { actualBalance: 90 },
        headers,
      )
    ).json()) as any;
    expect(closed.difference).toBeUndefined();
    const adminView = (await (
      await protectedGet(`/finance/sessions/${session.id}`)
    ).json()) as any;
    expect(adminView.session.difference).toBe(-10);
  });

  it("lists sessions as an array", async () => {
    const response = await protectedGet("/finance/sessions");
    expect(response.status).toBe(200);
    expect(Array.isArray(await response.json())).toBe(true);
  });

  it("opens the session for the token's user, ignoring userId in the body", async () => {
    const author = await insertTestUser();
    const other = await insertTestUser({ email: "otra@curvystyle.com" });
    const response = await jsonAs(author.id, "/finance/sessions", "POST", {
      userId: other.id,
      openingBalance: 200,
    });
    expect(response.status).toBe(200);
    const { sessionId } = (await response.json()) as { sessionId: number };
    const [session] = await getDb()
      .select({ userId: schema.financeCashSessions.userId })
      .from(schema.financeCashSessions)
      .where(eq(schema.financeCashSessions.id, sessionId));
    expect(session.userId).toBe(author.id);
  });

  it("opens a session and rejects a second open session", async () => {
    const user = await insertTestUser();
    const response = await protectedJson("/finance/sessions", "POST", {
      userId: user.id,
      openingBalance: 200,
    });
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      success: boolean;
      sessionId: number;
    };
    expect(data.success).toBe(true);
    expect(data.sessionId).toBeGreaterThan(0);
    const duplicate = await protectedJson("/finance/sessions", "POST", {
      userId: user.id,
      openingBalance: 50,
    });
    expect(duplicate.status).toBe(409);
    expect((await duplicate.json()) as { message: string }).toHaveProperty(
      "message",
    );
  });

  it("returns the active session of the token's user; only admins may ask for another", async () => {
    const user = await insertTestUser();
    const other = await insertTestUser({ email: "otra@curvystyle.com" });
    const asUser = await cachedBearer(memoryCache, "seller", { id: user.id });
    const active = (query = "") =>
      request(`/finance/sessions/active${query}`, { headers: asUser });
    expect((await active()).status).toBe(404);
    await insertTestSession(other.id, 100);
    expect((await active(`?userId=${other.id}`)).status).toBe(404);
    await insertTestSession(user.id, 100);
    const own = (await (await active()).json()) as {
      session: { userId: number };
    };
    expect(own.session.userId).toBe(user.id);
    const asAdmin = await protectedGet(
      `/finance/sessions/active?userId=${other.id}`,
    );
    expect(asAdmin.status).toBe(200);
    const data = (await asAdmin.json()) as { session: { userId: number } };
    expect(data.session.userId).toBe(other.id);
  });

  it("lists only the seller's own sessions", async () => {
    const user = await insertTestUser();
    const other = await insertTestUser({ email: "otra@curvystyle.com" });
    await insertTestSession(user.id, 100);
    await insertTestSession(other.id, 100);
    const response = await request("/finance/sessions", {
      headers: await cachedBearer(memoryCache, "seller", { id: user.id }),
    });
    const sessions = (await response.json()) as { userId: number }[];
    expect(sessions.map((s) => s.userId)).toEqual([user.id]);
    const all = (await (await protectedGet("/finance/sessions")).json()) as {
      userId: number;
    }[];
    expect(all).toHaveLength(2);
  });

  it("does not let a seller close, move or reconcile another seller's session", async () => {
    const intruder = await insertTestUser();
    const owner = await insertTestUser({ email: "duena@curvystyle.com" });
    const session = await insertTestSession(owner.id, 100);
    const headers = await cachedBearer(memoryCache, "seller", {
      id: intruder.id,
    });
    const send = (path: string, method: string, body: unknown) =>
      jsonRequest(path, method, body, headers);
    const close = await send(`/finance/sessions/${session.id}/close`, "PATCH", {
      actualBalance: 0,
    });
    expect(close.status).toBe(404);
    const move = await send(
      `/finance/sessions/${session.id}/transactions`,
      "POST",
      { type: "egreso", amount: 100, reason: "Retiro" },
    );
    expect(move.status).toBe(404);
    const recon = await send("/finance/reconciliations", "POST", {
      sessionId: session.id,
      countedCash: 0,
      countedYape: 0,
      countedCard: 0,
    });
    expect(recon.status).toBe(404);
    const [stored] = await getDb()
      .select()
      .from(schema.financeCashSessions)
      .where(eq(schema.financeCashSessions.id, session.id));
    expect(stored.status).toBe("open");
    expect(stored.expectedBalance).toBe(100);
    const reconciliations = await getDb()
      .select()
      .from(schema.financeReconciliations);
    expect(reconciliations).toHaveLength(0);
  });

  it("lets a seller close their own session", async () => {
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);
    const response = await jsonRequest(
      `/finance/sessions/${session.id}/close`,
      "PATCH",
      { actualBalance: 100 },
      await cachedBearer(memoryCache, "seller", { id: user.id }),
    );
    expect(response.status).toBe(200);
  });

  it("closes a session and computes its difference", async () => {
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);
    const response = await protectedJson(
      `/finance/sessions/${session.id}/close`,
      "PATCH",
      {
        actualBalance: 115,
      },
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      status: string;
      difference: number;
    };
    expect(data.status).toBe("closed");
    expect(data.difference).toBe(15);
    const missing = await protectedJson(
      "/finance/sessions/99999/close",
      "PATCH",
      {
        actualBalance: 0,
      },
    );
    expect(missing.status).toBe(404);
  });

  it("adds an ingreso transaction and rejects a closed session", async () => {
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);
    const response = await protectedJson(
      `/finance/sessions/${session.id}/transactions`,
      "POST",
      {
        type: "ingreso",
        amount: 50,
        reason: "Fondo adicional",
      },
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      success: boolean;
      transactionId: number;
    };
    expect(data.success).toBe(true);
    expect(data.transactionId).toBeGreaterThan(0);
    await protectedJson(`/finance/sessions/${session.id}/close`, "PATCH", {
      actualBalance: 150,
    });
    const closed = await protectedJson(
      `/finance/sessions/${session.id}/transactions`,
      "POST",
      {
        type: "ingreso",
        amount: 10,
        reason: "Test",
      },
    );
    expect(closed.status).toBe(409);
  });

  it("creates reconciliation and rejects a missing session", async () => {
    const user = await insertTestUser();
    const session = await insertTestSession(user.id, 100);
    const response = await protectedJson("/finance/reconciliations", "POST", {
      sessionId: session.id,
      countedCash: 100,
      countedYape: 0,
      countedCard: 0,
    });
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      success: boolean;
      reconciliationId: number;
    };
    expect(data.success).toBe(true);
    expect(data.reconciliationId).toBeGreaterThan(0);
    const missing = await protectedJson("/finance/reconciliations", "POST", {
      sessionId: 99999,
      countedCash: 0,
      countedYape: 0,
      countedCard: 0,
    });
    expect(missing.status).toBe(404);
  });
});
