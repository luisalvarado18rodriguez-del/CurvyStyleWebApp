import { Elysia } from "elysia";
import type { JWTPayload } from "jose";
import { configServer } from "../config";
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

export function createAuthGuard(sessions: SessionChecker) {
  return new Elysia().macro({
    requireAuth: {
      async resolve({ request, status }) {
        const auth = await authenticate(
          request.headers.get("Authorization"),
          sessions,
        );
        if ("error" in auth) return status(401, { message: auth.error });
        return { authUser: auth };
      },
    },
    requireAdmin: {
      async resolve({ request, status }) {
        const auth = await authenticate(
          request.headers.get("Authorization"),
          sessions,
        );
        if ("error" in auth) return status(401, { message: auth.error });
        if (auth.role !== "admin")
          return status(403, {
            message: "Acceso restringido a administradores",
          });
        return { authUser: auth };
      },
    },
  });
}

export type AuthGuard = ReturnType<typeof createAuthGuard>;
