import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "bun:test";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { decodeJwt } from "jose";
import {
  CacheUnavailableError,
  InMemoryCache,
  type CacheClient,
} from "../../core/redis";
import { purgeExpiredSessions } from "../../core/session";
import type { Storage } from "../../core/storage";
import { coreSessions, coreUsers } from "../../db/schema";
import { createApp } from "../../index";
import {
  applySchema,
  clearData,
  disposeTestDb,
  getDb,
  insertTestUserWithPassword,
} from "../helpers/db";

type SessionBody = {
  token: string;
  refreshToken: string;
  expiresIn: number;
  user: { id: number; email: string };
};

const PASSWORD = "Sesion123!";
const CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const noStorage = {} as Storage;
const fail = async (): Promise<never> => {
  throw new CacheUnavailableError();
};
const downCache: CacheClient = { get: fail, set: fail, del: fail, incr: fail };

let handle: (request: Request) => Promise<Response>;
// Tests have no socket, so the client IP comes from a test-only header.
const testIp = (request: Request) => request.headers.get("x-test-ip");
const useCache = (cache: CacheClient) => {
  const app = createApp(getDb(), noStorage, cache, { clientIp: testIp });
  handle = (incoming) => app.handle(incoming);
};
const post = (path: string, body: unknown, headers = {}) =>
  handle(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": CHROME_UA,
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const getWith = (path: string, token: string) =>
  handle(new Request(`http://localhost${path}`, { headers: bearer(token) }));
const login = async (email: string, password = PASSWORD) =>
  (await (
    await post("/auth/login", { email, password })
  ).json()) as SessionBody;
const refresh = (refreshToken: string) =>
  post("/auth/refresh", { refreshToken });
const sessionRow = async (token: string) => {
  const { sid } = decodeJwt(token) as { sid: string };
  const [row] = await getDb()
    .select()
    .from(coreSessions)
    .where(eq(coreSessions.id, sid));
  return row;
};

beforeAll(applySchema, 30000);
beforeEach(() => useCache(new InMemoryCache()));
afterEach(clearData, 30000);
afterAll(disposeTestDb, 30000);

describe("login sessions", () => {
  it("creates a session that stores only the refresh secret hash", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "a@cs.pe" });
    const response = await post("/auth/login", {
      email: "a@cs.pe",
      password: PASSWORD,
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as SessionBody;
    expect(body.user.email).toBe("a@cs.pe");
    expect(body.expiresIn).toBeGreaterThan(0);
    const row = await sessionRow(body.token);
    const secret = body.refreshToken.split(".")[1];
    expect(body.refreshToken.startsWith(`${row.id}.`)).toBe(true);
    expect(row.refreshTokenHash).toBe(
      createHash("sha256").update(secret).digest("hex"),
    );
    expect(row.refreshTokenHash).not.toContain(secret);
    expect(row.device).toBe("Chrome en Windows");
    expect(row.revokedAt).toBeNull();
  });

  it("rejects wrong credentials with a generic message", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "b@cs.pe" });
    const wrong = await post("/auth/login", {
      email: "b@cs.pe",
      password: "x",
    });
    const missing = await post("/auth/login", {
      email: "nadie@cs.pe",
      password: PASSWORD,
    });
    expect(wrong.status).toBe(401);
    expect(missing.status).toBe(401);
    expect(await wrong.json()).toEqual(await missing.json());
  });
});

describe("refresh rotation", () => {
  it("rotates the secret and revokes the session when an old one is reused", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "c@cs.pe" });
    const first = await login("c@cs.pe");
    const rotated = await refresh(first.refreshToken);
    expect(rotated.status).toBe(200);
    const second = (await rotated.json()) as SessionBody;
    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect((await getWith("/inventory", second.token)).status).toBe(200);
    expect((await refresh(first.refreshToken)).status).toBe(401);
    expect((await sessionRow(first.token)).revokedAt).not.toBeNull();
    expect((await refresh(second.refreshToken)).status).toBe(401);
    expect((await getWith("/inventory", second.token)).status).toBe(401);
  });

  it("rejects malformed refresh tokens", async () => {
    expect((await refresh("sin-punto")).status).toBe(401);
    expect((await post("/auth/refresh", {})).status).toBe(401);
  });
});

describe("logout", () => {
  it("invalidates the access token and the refresh token", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "d@cs.pe" });
    const session = await login("d@cs.pe");
    const out = await post("/auth/logout", {}, bearer(session.token));
    expect(out.status).toBe(200);
    expect((await getWith("/inventory", session.token)).status).toBe(401);
    expect(
      (await post("/auth/verify-token", {}, bearer(session.token))).status,
    ).toBe(401);
    expect((await refresh(session.refreshToken)).status).toBe(401);
    expect((await post("/auth/logout", {})).status).toBe(401);
  });
});

describe("disabled users", () => {
  it("cannot log in", async () => {
    await insertTestUserWithPassword(PASSWORD, {
      email: "e@cs.pe",
      enable: false,
    });
    const response = await post("/auth/login", {
      email: "e@cs.pe",
      password: PASSWORD,
    });
    expect(response.status).toBe(403);
  });

  it("lose their sessions when an admin disables them", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "admin@cs.pe" });
    const seller = await insertTestUserWithPassword(PASSWORD, {
      email: "f@cs.pe",
      role: "seller",
    });
    const admin = await login("admin@cs.pe");
    const session = await login("f@cs.pe");
    const disable = await handle(
      new Request(`http://localhost/users/${seller.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...bearer(admin.token) },
        body: JSON.stringify({ enable: false }),
      }),
    );
    expect(disable.status).toBe(200);
    expect((await getWith("/inventory", session.token)).status).toBe(401);
    expect((await refresh(session.refreshToken)).status).toBe(401);
  });

  it("cannot refresh when disabled outside the API", async () => {
    const user = await insertTestUserWithPassword(PASSWORD, {
      email: "g@cs.pe",
    });
    const session = await login("g@cs.pe");
    await getDb()
      .update(coreUsers)
      .set({ enable: false })
      .where(eq(coreUsers.id, user.id));
    expect((await refresh(session.refreshToken)).status).toBe(403);
    expect((await sessionRow(session.token)).revokedAt).not.toBeNull();
  });
});

describe("password change", () => {
  it("revokes every other session of the user", async () => {
    const user = await insertTestUserWithPassword(PASSWORD, {
      email: "h@cs.pe",
    });
    const current = await login("h@cs.pe");
    const other = await login("h@cs.pe");
    const response = await handle(
      new Request(`http://localhost/users/${user.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...bearer(current.token),
        },
        body: JSON.stringify({ password: "NuevaClave1!" }),
      }),
    );
    expect(response.status).toBe(200);
    expect((await getWith("/inventory", current.token)).status).toBe(200);
    expect((await getWith("/inventory", other.token)).status).toBe(401);
    expect((await refresh(other.refreshToken)).status).toBe(401);
  });
});

describe("purgeExpiredSessions", () => {
  it("deletes only sessions expired or revoked past the retention window", async () => {
    const user = await insertTestUserWithPassword(PASSWORD);
    const now = new Date("2026-06-30T12:00:00Z");
    const daysAgo = (days: number) =>
      new Date(now.getTime() - days * 86_400_000);
    const row = (id: string, expiresAt: Date, revokedAt: Date | null) => ({
      id,
      userId: user.id,
      refreshTokenHash: "x",
      expiresAt,
      revokedAt,
    });
    await getDb()
      .insert(coreSessions)
      .values([
        row("old-expired", daysAgo(31), null),
        row("old-revoked", daysAgo(-5), daysAgo(40)),
        row("recent-expired", daysAgo(2), null),
        row("recent-revoked", daysAgo(-5), daysAgo(3)),
        row("active", daysAgo(-5), null),
      ]);
    expect(await purgeExpiredSessions(getDb(), now)).toBe(2);
    const left = await getDb()
      .select({ id: coreSessions.id })
      .from(coreSessions);
    expect(left.map((session) => session.id).sort()).toEqual([
      "active",
      "recent-expired",
      "recent-revoked",
    ]);
  });
});

describe("rate limiting", () => {
  it("returns 429 with Retry-After on the 11th login attempt", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "i@cs.pe" });
    for (let attempt = 0; attempt < 10; attempt++) {
      const response = await post("/auth/login", {
        email: "i@cs.pe",
        password: "mal",
      });
      expect(response.status).toBe(401);
    }
    const blocked = await post("/auth/login", {
      email: "i@cs.pe",
      password: PASSWORD,
    });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await blocked.json()).toHaveProperty("message");
  });

  it("upgrades a legacy password hash on login", async () => {
    const { hashPassword } = await import("../../core/password");
    const [, , salt, hash] = (await hashPassword(PASSWORD, 100_000)).split("$");
    await insertTestUserWithPassword("ignored", {
      email: "legacy@cs.pe",
      passwordHash: `${salt}:${hash}`,
    });
    expect(
      (await post("/auth/login", { email: "legacy@cs.pe", password: PASSWORD }))
        .status,
    ).toBe(200);
    const [row] = await getDb()
      .select({ passwordHash: coreUsers.passwordHash })
      .from(coreUsers)
      .where(eq(coreUsers.email, "legacy@cs.pe"));
    expect(row.passwordHash.startsWith("pbkdf2_sha256$600000$")).toBe(true);
  });

  it("limits refresh attempts too", async () => {
    for (let attempt = 0; attempt < 10; attempt++)
      expect((await refresh("sid.secreto")).status).toBe(401);
    expect((await refresh("sid.secreto")).status).toBe(429);
  });

  it("keeps limiting in memory when the cache is unavailable", async () => {
    useCache(downCache);
    await insertTestUserWithPassword(PASSWORD, { email: "j@cs.pe" });
    const attempt = () =>
      post("/auth/login", { email: "j@cs.pe", password: "mal" });
    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(429);
  });

  it("applies a global per-IP limit to every route", async () => {
    const hit = (ip: string) =>
      handle(
        new Request("http://localhost/", { headers: { "x-test-ip": ip } }),
      );
    for (let i = 0; i < 300; i++)
      expect((await hit("203.0.113.77")).status).toBe(200);
    expect((await hit("203.0.113.77")).status).toBe(429);
    expect((await hit("203.0.113.78")).status).toBe(200);
  });

  it("does not lock the real user out from another IP", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "m@cs.pe" });
    for (let i = 0; i < 11; i++)
      await post(
        "/auth/login",
        { email: "m@cs.pe", password: "mal" },
        { "x-test-ip": "203.0.113.9" },
      );
    const legit = await post(
      "/auth/login",
      { email: "m@cs.pe", password: PASSWORD },
      { "x-test-ip": "198.51.100.7" },
    );
    expect(legit.status).toBe(200);
  });

  it("limits one IP that rotates emails", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++)
      statuses.push(
        (
          await post(
            "/auth/login",
            { email: `x${i}@cs.pe`, password: "mal" },
            { "x-test-ip": "203.0.113.50" },
          )
        ).status,
      );
    expect(statuses.slice(0, 30).every((s) => s === 401)).toBe(true);
    expect(statuses[30]).toBe(429);
    const other = await post(
      "/auth/login",
      { email: "x0@cs.pe", password: "mal" },
      { "x-test-ip": "203.0.113.51" },
    );
    expect(other.status).toBe(401);
  });
});

describe("web refresh cookie (M8)", () => {
  const asWeb = { "x-session-transport": "cookie" };
  const cookieOf = (response: Response) =>
    (response.headers.get("set-cookie") ?? "").split(";")[0];

  it("keeps the refresh token out of the body and in an HttpOnly cookie", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "web@cs.pe" });
    const response = await post(
      "/auth/login",
      { email: "web@cs.pe", password: PASSWORD },
      asWeb,
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as Partial<SessionBody>;
    expect(body.token).toBeString();
    expect(body.refreshToken).toBeUndefined();
    const header = response.headers.get("set-cookie") ?? "";
    expect(header).toContain("HttpOnly");
    expect(header).toContain("Path=/auth");
    expect(header).toContain("SameSite=Strict");

    const renewed = await post(
      "/auth/refresh",
      {},
      {
        ...asWeb,
        Cookie: cookieOf(response),
      },
    );
    expect(renewed.status).toBe(200);
    expect(
      ((await renewed.json()) as Partial<SessionBody>).refreshToken,
    ).toBeUndefined();
    expect(cookieOf(renewed)).not.toBe(cookieOf(response));
    // The rotated-out cookie is now a reused token.
    const reused = await post(
      "/auth/refresh",
      {},
      {
        ...asWeb,
        Cookie: cookieOf(response),
      },
    );
    expect(reused.status).toBe(401);
  });

  it("clears the cookie on logout", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "web2@cs.pe" });
    const session = (await (
      await post(
        "/auth/login",
        { email: "web2@cs.pe", password: PASSWORD },
        asWeb,
      )
    ).json()) as SessionBody;
    const out = await post("/auth/logout", {}, bearer(session.token));
    expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});

describe("auth guard", () => {
  it("accepts a valid token when the cache is empty", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "k@cs.pe" });
    const session = await login("k@cs.pe");
    useCache(new InMemoryCache());
    expect((await getWith("/inventory", session.token)).status).toBe(200);
  });

  it("falls back to the table when the cache client throws", async () => {
    await insertTestUserWithPassword(PASSWORD, { email: "l@cs.pe" });
    useCache(downCache);
    const session = await login("l@cs.pe");
    expect((await getWith("/inventory", session.token)).status).toBe(200);
    await post("/auth/logout", {}, bearer(session.token));
    expect((await getWith("/inventory", session.token)).status).toBe(401);
  });
});
