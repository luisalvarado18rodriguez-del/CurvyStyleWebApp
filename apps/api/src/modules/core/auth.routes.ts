import { randomUUID } from "node:crypto";
import type { Server } from "bun";
import { Elysia, status, t } from "elysia";
import { configServer } from "../../config";
import { audit, type IpResolver } from "../../core/audit";
import { authenticate, type AuthGuard } from "../../core/auth.guard";
import { generateAccessToken } from "../../core/jwt";
import { hashPassword, needsRehash, verifyPassword } from "../../core/password";
import {
  hitRateLimit,
  LOGIN_PER_ACCOUNT,
  LOGIN_PER_IP,
  tooManyRequests,
} from "../../core/rate-limit";
import type { CacheClient } from "../../core/redis";
import { generarContrasenaFacilDeDecir } from "../../core/segurity/password";
import type { SessionContext, SessionService } from "../../core/session";
import type { DB } from "../../db/connection";
import { coreService } from "./core.service";

export type AuthDeps = {
  database: DB;
  sessions: SessionService;
  cache: CacheClient;
  guard: AuthGuard;
  clientIp: IpResolver;
};
type RequestInfo = { request: Request; server: Server<unknown> | null };

const INVALID_CREDENTIALS = "Credenciales inválidas";
const INVALID_SESSION = "Sesión inválida o expirada";
const INACTIVE_ACCOUNT = "Cuenta inactiva. Contacte al administrador.";
export const MIN_PASSWORD_LENGTH = 8;

// The web asks for its refresh token in an HttpOnly cookie, which scripts on
// the page cannot read; the mobile app keeps receiving it in the body.
export const REFRESH_COOKIE = "cs_refresh";
export const TRANSPORT_HEADER = "x-session-transport";
const wantsCookie = (request: Request) =>
  request.headers.get(TRANSPORT_HEADER) === "cookie";

function refreshCookie(value: string, maxAge: number): string {
  const parts = [
    `${REFRESH_COOKIE}=${value}`,
    "Path=/auth",
    "HttpOnly",
    `SameSite=${configServer.auth.refreshCookieSameSite}`,
    `Max-Age=${maxAge}`,
  ];
  if (
    configServer.server.isProduction ||
    configServer.auth.refreshCookieSameSite === "None"
  )
    parts.push("Secure");
  return parts.join("; ");
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie") ?? "";
  for (const pair of header.split(";")) {
    const [key, ...rest] = pair.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

// Unknown emails still pay for a hash so timing does not reveal them.
let decoyHash: Promise<string> | undefined;

function sessionContext(deps: AuthDeps, info: RequestInfo): SessionContext {
  return {
    ip: deps.clientIp(info.request, info.server),
    userAgent: info.request.headers.get("user-agent"),
  };
}

async function sessionResponse(
  database: DB,
  request: Request,
  userId: number,
  sid: string,
  refreshToken: string,
) {
  const user = (await coreService.getUserLoginData(database, userId))!;
  const body = {
    user,
    token: await generateAccessToken({ ...user, sid }),
    expiresIn: configServer.auth.accessExpireIn,
  };
  if (!wantsCookie(request)) return Response.json({ ...body, refreshToken });
  return Response.json(body, {
    headers: {
      "Set-Cookie": refreshCookie(
        encodeURIComponent(refreshToken),
        configServer.auth.refreshExpireIn,
      ),
    },
  });
}

async function checkCredentials(
  database: DB,
  body: { email: string; password: string },
) {
  const credentials = await coreService.getUserCredentials(
    database,
    body.email,
  );
  decoyHash ??= hashPassword(randomUUID());
  const stored = credentials?.passwordHash ?? (await decoyHash);
  const valid = await verifyPassword(body.password, stored);
  if (!credentials || !valid) return null;
  // Hashes from before the 600k iterations are upgraded on a good login.
  if (needsRehash(credentials.passwordHash))
    await coreService.updateUser(database, {
      id: credentials.id,
      passwordHash: await hashPassword(body.password),
    });
  return credentials;
}

// Per IP + account (a wrong password elsewhere never locks the real user out)
// and per IP across accounts (rotating emails does not bypass it).
async function limitLogin(deps: AuthDeps, ip: string | null, email: string) {
  const who = ip ?? "unknown";
  const perAccount = await hitRateLimit(
    deps.cache,
    "login",
    `${who}|${email}`,
    LOGIN_PER_ACCOUNT,
  );
  if (!perAccount.allowed) return tooManyRequests(perAccount.retryAfter);
  if (!ip) return null;
  const perIp = await hitRateLimit(deps.cache, "login-ip", ip, LOGIN_PER_IP);
  return perIp.allowed ? null : tooManyRequests(perIp.retryAfter);
}

async function login(
  deps: AuthDeps,
  input: { email: string; password: string },
  info: RequestInfo,
) {
  const email = input.email.trim().toLowerCase();
  const ctx = sessionContext(deps, info);
  const limited = await limitLogin(deps, ctx.ip ?? null, email);
  if (limited) return limited;
  const credentials = await checkCredentials(deps.database, {
    email,
    password: input.password,
  });
  if (!credentials) {
    await audit(deps.database, {
      action: "auth.login_failed",
      entity: "user",
      data: { email },
      ip: ctx.ip,
    });
    return status(401, { message: INVALID_CREDENTIALS });
  }
  if (credentials.enable === false)
    return status(403, { message: INACTIVE_ACCOUNT });
  const { sessionId, refreshToken } = await deps.sessions.createSession(
    credentials.id,
    ctx,
  );
  await audit(deps.database, {
    actorId: credentials.id,
    action: "auth.login",
    entity: "user",
    entityId: credentials.id,
    ip: ctx.ip,
  });
  return sessionResponse(
    deps.database,
    info.request,
    credentials.id,
    sessionId,
    refreshToken,
  );
}

async function refresh(deps: AuthDeps, body: unknown, info: RequestInfo) {
  const presented = (body as { refreshToken?: unknown } | null)?.refreshToken;
  const token =
    typeof presented === "string"
      ? presented
      : (readCookie(info.request, REFRESH_COOKIE) ?? "");
  const ctx = sessionContext(deps, info);
  const limited = await hitRateLimit(
    deps.cache,
    "refresh",
    `${ctx.ip ?? "unknown"}|${token.split(".")[0]}`,
  );
  if (!limited.allowed) return tooManyRequests(limited.retryAfter);
  const rotated = await deps.sessions.rotateSession(token, ctx);
  if (!rotated) return status(401, { message: INVALID_SESSION });
  if (!(await coreService.isUserEnabled(deps.database, rotated.userId))) {
    await deps.sessions.revokeSession(rotated.sessionId);
    return status(403, { message: INACTIVE_ACCOUNT });
  }
  return sessionResponse(
    deps.database,
    info.request,
    rotated.userId,
    rotated.sessionId,
    rotated.refreshToken,
  );
}

// Only confirms who the token belongs to. Renewing is /auth/refresh's job, so
// a stolen access token cannot keep itself alive.
async function verify(deps: AuthDeps, request: Request) {
  const auth = await authenticate(
    request.headers.get("Authorization"),
    deps.sessions,
  );
  if ("error" in auth) return status(401, { message: auth.error });
  const user = await coreService.getUserLoginData(
    deps.database,
    Number(auth.id),
  );
  if (!user) return status(401, { message: "Token inválido" });
  return { user };
}

export const registerBody = t.Object({
  email: t.String({ format: "email", maxLength: 254 }),
  password: t.String({ minLength: MIN_PASSWORD_LENGTH, maxLength: 128 }),
  full_name: t.String({ minLength: 1, maxLength: 120 }),
  role: t.Optional(t.Union([t.Literal("admin"), t.Literal("seller")])),
});

async function register(
  database: DB,
  body: typeof registerBody.static,
  actorId: number,
) {
  const email = body.email.trim().toLowerCase();
  const existing = await coreService.getUserCredentials(database, email);
  if (existing)
    return status(400, { message: "El correo electrónico ya está registrado" });
  const user = await coreService.saveUser(database, {
    email,
    password_hash: await hashPassword(body.password),
    full_name: body.full_name,
    role: body.role,
  });
  await audit(database, {
    actorId,
    action: "user.create",
    entity: "user",
    entityId: user.id,
    data: { email, role: user.role },
  });
  return { message: "Usuario creado correctamente", user };
}

export function createAuthRoutes(deps: AuthDeps) {
  return new Elysia({ prefix: "/auth" })
    .use(deps.guard)
    .post("/login", (ctx) => login(deps, ctx.body, ctx), {
      body: t.Object({
        email: t.String({ maxLength: 254 }),
        password: t.String({ maxLength: 128 }),
      }),
    })
    .post("/refresh", (ctx) => refresh(deps, ctx.body, ctx))
    .post("/verify-token", ({ request }) => verify(deps, request))
    .post(
      "/logout",
      async ({ authUser, set }) => {
        await deps.sessions.revokeSession(authUser.sid);
        set.headers["set-cookie"] = refreshCookie("", 0);
        return { message: "Sesión cerrada correctamente" };
      },
      { requireAuth: true },
    )
    .get(
      "/generate-password",
      () => ({ password: generarContrasenaFacilDeDecir(10) }),
      { requireAdmin: true },
    )
    .post(
      "/register",
      ({ body, authUser }) =>
        register(deps.database, body, Number(authUser.id)),
      { requireAdmin: true, body: registerBody },
    );
}
