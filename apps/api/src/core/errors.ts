import { randomUUID } from "node:crypto";

// A business error whose message is safe to show to the client.
export class AppError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 422,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const badRequest = (message: string) => new AppError(400, message);
export const notFound = (message: string) => new AppError(404, message);
export const conflict = (message: string) => new AppError(409, message);

// SQLSTATE of a Postgres error, also when drizzle wraps it in `cause`.
export function pgErrorCode(error: unknown): string | undefined {
  for (let current = error, depth = 0; current && depth < 5; depth++) {
    const errno = (current as { errno?: unknown }).errno;
    if (typeof errno === "string" && /^[0-9A-Z]{5}$/.test(errno)) return errno;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

type ValidationLike = {
  all?: { path?: string; summary?: string; message?: string }[];
};

// Elysia's validation message is a JSON dump of the schema; keep only the
// first problem so the client gets something readable.
export function validationMessage(error: unknown): string {
  const first = (error as ValidationLike)?.all?.[0];
  if (!first) return "Datos inválidos";
  const field = first.path?.replace(/^\//, "").replaceAll("/", ".");
  const detail = first.summary ?? first.message ?? "valor inválido";
  return field ? `Datos inválidos en ${field}: ${detail}` : "Datos inválidos";
}

// Unexpected errors are logged with an id; the client only gets the id.
export function internalError(error: unknown): {
  message: string;
  errorId: string;
} {
  const errorId = randomUUID();
  console.error(`[API Error ${errorId}]`, error);
  return { message: "Error interno del servidor", errorId };
}
