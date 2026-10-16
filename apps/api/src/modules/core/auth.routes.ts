import { randomUUID } from "node:crypto";
import type { Server } from "bun";
import { Elysia, status } from "elysia";
import { configServer } from "../../config";
import { authenticate, type AuthGuard } from "../../core/auth.guard";
import { generateAccessToken } from "../../core/jwt";
import { hashPassword, verifyPassword } from "../../core/password";
import { hitRateLimit } from "../../core/rate-limit";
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
};
type LoginBody = { email: string; password: string };
type RegisterBody = {
  email?: string;
  password: string;
  full_name: string;
  role?: "admin" | "seller";
};
type RequestInfo = { request: Request; server: Server<unknown> | null };

const INVALID_CREDENTIALS = "Credenciales inválidas";
const INVALID_SESSION = "Sesión inválida o expirada";
const INACTIVE_ACCOUNT = "Cuenta inactiva. Contacte al administrador.";
// Unknown emails still pay for a hash so timing does not reveal them.
let decoyHash: Promise<string> | undefined;

function sessionContext({ request, server }: RequestInfo): SessionContext {
  return {
    ip: server?.requestIP(request)?.address ?? null,
    userAgent: request.headers.get("user-agent"),
  };
}

async function limitAttempt(
  deps: AuthDeps,
  scope: string,
  key: string,
  info: RequestInfo,
) {
  const ip = sessionContext(info).ip ?? "unknown";
  const result = await hitRateLimit(deps.cache, scope, `${ip}|${key}`);
  if (result.allowed) return null;
  return new Response(
    JSON.stringify({
      message: "Demasiados intentos. Intente nuevamente más tarde.",
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(result.retryAfter),
      },
    },
  );
}

async function sessionResponse(
  database: DB,
  userId: number,
  sid: string,
  refreshToken: string,
) {
  const user = (await coreService.getUserLoginData(database, userId))!;
  const token = await generateAccessToken({ ...user, sid });
  return {
    user,
    token,
    refreshToken,
    expiresIn: configServer.auth.accessExpireIn,
  };
}

async function checkCredentials(database: DB, body: LoginBody) {
  const credentials = await coreService.getUserCredentials(
    database,
    body.email,
  );
  decoyHash ??= hashPassword(randomUUID());
  const stored = credentials?.passwordHash ?? (await decoyHash);
  const valid = await verifyPassword(String(body.password), stored);
  return credentials && valid ? credentials : null;
}

async function login(deps: AuthDeps, input: unknown, info: RequestInfo) {
  const body = { email: "", password: "", ...(input as Partial<LoginBody>) };
  const email = String(body.email).trim().toLowerCase();
  const limited = await limitAttempt(deps, "login", email, info);
  if (limited) return limited;
  const credentials = await checkCredentials(deps.database, body);
  if (!credentials) return status(401, { message: INVALID_CREDENTIALS });
  if (credentials.enable === false)
    return status(403, { message: INACTIVE_ACCOUNT });
  const { sessionId, refreshToken } = await deps.sessions.createSession(
    credentials.id,
    sessionContext(info),
  );
  return sessionResponse(
    deps.database,
    credentials.id,
    sessionId,
    refreshToken,
  );
}

async function refresh(deps: AuthDeps, body: unknown, info: RequestInfo) {
  const presented = (body as { refreshToken?: unknown } | null)?.refreshToken;
  const token = typeof presented === "string" ? presented : "";
  const limited = await limitAttempt(
    deps,
    "refresh",
    token.split(".")[0],
    info,
  );
  if (limited) return limited;
  const rotated = await deps.sessions.rotateSession(
    token,
    sessionContext(info),
  );
  if (!rotated) return status(401, { message: INVALID_SESSION });
  if (!(await coreService.isUserEnabled(deps.database, rotated.userId))) {
    await deps.sessions.revokeSession(rotated.sessionId);
    return status(403, { message: INACTIVE_ACCOUNT });
  }
  return sessionResponse(
    deps.database,
    rotated.userId,
    rotated.sessionId,
    rotated.refreshToken,
  );
}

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
  return { user, token: await generateAccessToken({ ...user, sid: auth.sid }) };
}

async function register(database: DB, body: RegisterBody) {
  const { email, password, full_name, role } = body;
  if (!email)
    return status(400, { message: "El correo electrónico es requerido" });
  const existing = await coreService.getUserCredentials(database, email);
  if (existing)
    return status(400, { message: "El correo electrónico ya está registrado" });
  const password_hash = await hashPassword(password);
  const user = await coreService.saveUser(database, {
    email,
    password_hash,
    full_name,
    role,
  });
  return { message: "Usuario creado correctamente", user };
}

export function createAuthRoutes(deps: AuthDeps) {
  return new Elysia({ prefix: "/auth" })
    .use(deps.guard)
    .post("/login", (ctx) => login(deps, ctx.body, ctx))
    .post("/refresh", (ctx) => refresh(deps, ctx.body, ctx))
    .post("/verify-token", ({ request }) => verify(deps, request))
    .post(
      "/logout",
      async ({ authUser }) => {
        await deps.sessions.revokeSession(authUser.sid);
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
      ({ body }) => register(deps.database, body as RegisterBody),
      { requireAdmin: true },
    );
}
