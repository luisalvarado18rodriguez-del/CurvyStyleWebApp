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

  it("renews a valid token and rejects invalid or missing tokens", async () => {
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
      token: string;
      user: { email: string };
    };
    expect(typeof data.token).toBe("string");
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
    expect(response.status).toBe(200);
    expect(Array.isArray(await response.json())).toBe(true);
  });

  it("creates a product with variants", async () => {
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
    const update = await protectedJson(`/inventory/${product.id}`, "PUT", {
      name: "Nombre Modificado",
      category: "Accesorios",
    });
    expect(update.status).toBe(200);
    const data = (await update.json()) as { name: string; category: string };
    expect(data.name).toBe("Nombre Modificado");
    expect(data.category).toBe("Accesorios");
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
      new File([new Uint8Array([1, 2, 3])], "sample.png", {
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
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    expect((await request("/files/missing")).status).toBe(404);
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

  it("processes a sale and returns its order ID", async () => {
    const user = await insertTestUser();
    const { variant } = await insertTestVariant(10);
    const [method] = await salesService.getPaymentMethods(getDb());
    const response = await protectedJson("/sales", "POST", {
      userId: user.id,
      subtotal: 50,
      discount: 0,
      total: 50,
      items: [
        { variantId: variant.id, quantity: 1, unitPrice: 50, totalPrice: 50 },
      ],
      payments: [{ methodId: method.id, amount: 50 }],
    });
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      success: boolean;
      orderId: number;
    };
    expect(data.success).toBe(true);
    expect(data.orderId).toBeGreaterThan(0);
  });

  it("returns 500 with success false for an invalid variant", async () => {
    const user = await insertTestUser();
    const [method] = await salesService.getPaymentMethods(getDb());
    const response = await protectedJson("/sales", "POST", {
      userId: user.id,
      subtotal: 50,
      discount: 0,
      total: 50,
      items: [{ variantId: 99999, quantity: 1, unitPrice: 50, totalPrice: 50 }],
      payments: [{ methodId: method.id, amount: 50 }],
    });
    expect(response.status).toBe(500);
    const data = (await response.json()) as { success: boolean };
    expect(data.success).toBe(false);
  });

  it("records the sale under the token's user, ignoring userId in the body", async () => {
    const author = await insertTestUser();
    const other = await insertTestUser({ email: "otra@curvystyle.com" });
    const { variant } = await insertTestVariant(10);
    const [method] = await salesService.getPaymentMethods(getDb());
    const response = await jsonAs(author.id, "/sales", "POST", {
      userId: other.id,
      subtotal: 50,
      discount: 0,
      total: 50,
      items: [
        { variantId: variant.id, quantity: 1, unitPrice: 50, totalPrice: 50 },
      ],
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
});

describe("finance routes", () => {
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
    expect(duplicate.status).toBe(400);
    expect((await duplicate.json()) as { error: string }).toHaveProperty(
      "error",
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
    expect(missing.status).toBe(400);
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
    expect(closed.status).toBe(400);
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
    expect(missing.status).toBe(400);
  });
});
