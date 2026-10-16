import { Elysia } from "elysia";
import { configServer } from "../config";
import { validateToken } from "./jwt";

async function readAuthorization(header: string | null) {
  const result = await validateToken(
    header ?? undefined,
    configServer.auth.jwtSecret,
  );
  return result;
}

export const authGuard = new Elysia({ name: "auth-guard" }).macro({
  requireAuth: {
    async resolve({ request, status }) {
      const result = await readAuthorization(
        request.headers.get("Authorization"),
      );
      if ("error" in result) return status(401, { message: result.error });
      return { authUser: result };
    },
  },
  requireAdmin: {
    async resolve({ request, status }) {
      const result = await readAuthorization(
        request.headers.get("Authorization"),
      );
      if ("error" in result) return status(401, { message: result.error });
      if (result.role !== "admin")
        return status(403, {
          message: "Acceso restringido a administradores",
        });
      return { authUser: result };
    },
  },
});
