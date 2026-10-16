import { Elysia, status } from "elysia";
import { configServer } from "../../config";
import { authGuard } from "../../core/auth.guard";
import { generateToken, validateToken } from "../../core/jwt";
import { hashPassword, verifyPassword } from "../../core/password";
import { generarContrasenaFacilDeDecir } from "../../core/segurity/password";
import { db, type DB } from "../../db/connection";
import { coreService } from "./core.service";

type LoginBody = { email: string; password: string };
type RegisterBody = {
  email?: string;
  password: string;
  full_name: string;
  role?: "admin" | "seller";
};

async function issueToken(
  user: NonNullable<Awaited<ReturnType<typeof coreService.getUserLoginData>>>,
) {
  return generateToken(user, configServer.auth.jwtSecret);
}

async function login(database: DB, body: LoginBody) {
  const { email, password } = body;
  const credentials = await coreService.getUserCredentials(database, email);
  if (!credentials)
    return status(401, {
      message: "Credenciales inválidas (Usuario no encontrado)",
    });
  if (!credentials.passwordHash)
    return status(401, {
      message: "Credenciales inválidas (Error de configuración)",
    });
  if (credentials.enable === false)
    return status(403, {
      message: "Cuenta inactiva. Contacte al administrador.",
    });
  if (!(await verifyPassword(password, credentials.passwordHash)))
    return status(401, {
      message: "Credenciales inválidas (Contraseña incorrecta)",
    });
  const user = (await coreService.getUserLoginData(database, credentials.id))!;
  return { user, token: await issueToken(user), expiresIn: "1d" };
}

async function verify(database: DB, request: Request) {
  const result = await validateToken(
    request.headers.get("Authorization") ?? undefined,
    configServer.auth.jwtSecret,
  );
  if ("error" in result) return status(401, { message: result.error });
  const user = (await coreService.getUserLoginData(
    database,
    result.id as number,
  ))!;
  return { user, token: await issueToken(user) };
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

export function createAuthRoutes(database: DB = db) {
  return new Elysia({ prefix: "/auth" })
    .use(authGuard)
    .post("/login", ({ body }) => login(database, body as LoginBody))
    .post("/verify-token", ({ request }) => verify(database, request))
    .get(
      "/generate-password",
      () => ({ password: generarContrasenaFacilDeDecir(10) }),
      {
        requireAdmin: true,
      },
    )
    .post("/register", ({ body }) => register(database, body as RegisterBody), {
      requireAdmin: true,
    });
}
