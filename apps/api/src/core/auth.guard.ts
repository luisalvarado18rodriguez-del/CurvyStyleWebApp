import { Elysia } from "elysia";
import type { JWTPayload } from "jose";
import { configServer } from "../config";
import { AppError } from "./errors";
import { validateToken } from "./jwt";
import type { SessionService } from "./session";

export type SessionChecker = Pick<SessionService, "isSessionActive">;
export type AuthUser = JWTPayload & { sid: string };

export async function authenticate(
  header: string | null,
  sessions: SessionChecker,
): Promise<AuthUser | { error: string }> {
  const result = await validateToken(
    header ?? undefined,
    configServer.auth.jwtSecret,
  );
  if ("error" in result) return { error: result.error as string };
  if (typeof result.sid !== "string") return { error: "Token inválido" };
  if (!(await sessions.isSessionActive(result.sid)))
    return { error: "La sesión fue cerrada. Vuelve a iniciar sesión." };
  return { ...result, sid: result.sid };
}

// Authentication runs in `transform`, before Elysia validates the body, so an
// anonymous caller or a seller gets 401/403 and never learns the body schema.
// `resolve` then hands the already checked user to the handler.
export function createAuthGuard(sessions: SessionChecker) {
  const checked = new WeakMap<Request, AuthUser>();
  const check = async (
    request: Request,
    adminOnly: boolean,
  ): Promise<{ status: 401 | 403; message: string } | null> => {
    const auth = await authenticate(
      request.headers.get("Authorization"),
      sessions,
    );
    if ("error" in auth) return { status: 401, message: String(auth.error) };
    if (adminOnly && auth.role !== "admin")
      return { status: 403, message: "Acceso restringido a administradores" };
    checked.set(request, auth);
    return null;
  };
  const authUserOf = (request: Request) => ({
    authUser: checked.get(request) as AuthUser,
  });
  // Thrown, not returned: transform hooks end the request by throwing, and
  // the app's onError turns the AppError into the 401/403 response.
  const deny =
    (adminOnly: boolean) =>
    async ({ request }: { request: Request }): Promise<void> => {
      const denied = await check(request, adminOnly);
      if (denied) throw new AppError(denied.status, denied.message);
    };
  return new Elysia().macro({
    requireAuth: {
      transform: deny(false),
      resolve: ({ request }) => authUserOf(request),
    },
    requireAdmin: {
      transform: deny(true),
      resolve: ({ request }) => authUserOf(request),
    },
  });
}

export type AuthGuard = ReturnType<typeof createAuthGuard>;
