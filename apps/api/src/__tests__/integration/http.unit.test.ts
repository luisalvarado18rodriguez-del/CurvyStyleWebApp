import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import { configServer } from "../../config";
import { createAuthGuard } from "../../core/auth.guard";
import { InMemoryCache } from "../../core/redis";
import { createSessionService } from "../../core/session";
import type { Storage } from "../../core/storage";
import type { DB } from "../../db/connection";
import { createApp } from "../../index";
import { cachedBearer } from "../helpers/auth";

const files = new Map<string, { body: Uint8Array; contentType: string }>();
const fakeStorage: Storage = {
  putObject: async (key, data, contentType) => {
    files.set(key, { body: new Uint8Array(data as ArrayBuffer), contentType });
  },
  getObject: async (key) => files.get(key) ?? null,
  deleteObject: async (key) => {
    files.delete(key);
  },
  presignGetUrl: (key) => `https://example.test/${key}`,
};
const memoryCache = new InMemoryCache();
const app = createApp(undefined, fakeStorage, memoryCache);
const request = (path: string, init: RequestInit = {}) =>
  app.handle(new Request(`http://localhost${path}`, init));
const bearer = (role: "admin" | "seller") => cachedBearer(memoryCache, role);

describe("HTTP without external services", () => {
  it("serves the health route and allows the configured frontend origin", async () => {
    const response = await request("/", {
      headers: { Origin: configServer.server.domainFrontend },
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Curvystyle API - Online");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
      configServer.server.domainFrontend,
    );
  });

  it("does not expose CORS headers to another origin", async () => {
    const response = await request("/", {
      headers: { Origin: "https://untrusted.example" },
    });
    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("answers authenticated route preflight requests", async () => {
    const response = await request("/inventory/upload-image", {
      method: "OPTIONS",
      headers: {
        Origin: configServer.server.domainFrontend,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Authorization, Content-Type",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Methods")).toContain(
      "POST",
    );
    expect(response.headers.get("Access-Control-Allow-Headers")).toContain(
      "Authorization",
    );
  });

  it.each([
    "/users",
    "/inventory",
    "/sales/payment-methods",
    "/finance/sessions",
    "/history/movements",
  ])("requires a JWT on %s", async (path) => {
    const response = await request(path);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      message: "No se ha enviado el token",
    });
  });

  it("rejects sellers from admin routes and accepts the admin password route", async () => {
    const seller = await bearer("seller");
    expect((await request("/users", { headers: seller })).status).toBe(403);
    expect(
      (
        await request("/auth/register", {
          method: "POST",
          headers: seller,
        })
      ).status,
    ).toBe(403);
    const admin = await bearer("admin");
    expect(
      (await request("/auth/generate-password", { headers: admin })).status,
    ).toBe(200);
  });

  it("exposes the decoded JWT payload to protected handlers", async () => {
    const sessions = createSessionService(
      undefined as unknown as DB,
      memoryCache,
    );
    const guarded = new Elysia()
      .use(createAuthGuard(sessions))
      .get("/who", ({ authUser }) => authUser, { requireAuth: true });
    const headers = await cachedBearer(memoryCache, "seller", {
      id: 7,
      email: "seller@example.com",
      fullName: "Seller",
    });
    const response = await guarded.handle(
      new Request("http://localhost/who", { headers }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: 7,
      email: "seller@example.com",
      role: "seller",
      fullName: "Seller",
    });
  });

  it("keeps login public and answers an unknown user generically", async () => {
    const emptyDatabase = {
      select: () => ({ from: () => ({ where: async () => [] }) }),
    } as unknown as DB;
    const testApp = createApp(emptyDatabase, fakeStorage, memoryCache);
    const response = await testApp.handle(
      new Request("http://localhost/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "unknown@example.com",
          password: "secret",
        }),
      }),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      message: "Credenciales inválidas",
    });
  });

  it("returns the existing 401 message when verifying an invalid token", async () => {
    const response = await request("/auth/verify-token", {
      method: "POST",
      headers: { Authorization: "Bearer invalid.token.here" },
    });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: "Token inválido" });
  });

  it("uploads and serves a file through the injected storage", async () => {
    const form = new FormData();
    form.set("file", new File(["abc"], "photo.png", { type: "image/png" }));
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
    expect(await file.text()).toBe("abc");
    expect((await request("/files/missing")).status).toBe(404);
  });

  it("formats unhandled service errors as JSON with status 500", async () => {
    const brokenDatabase = {
      select: () => {
        throw new Error("Fallo de prueba");
      },
    } as unknown as DB;
    const failingApp = createApp(brokenDatabase, fakeStorage, memoryCache);
    const response = await failingApp.handle(
      new Request("http://localhost/inventory", {
        headers: await bearer("admin"),
      }),
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Fallo de prueba" });
  });
});
