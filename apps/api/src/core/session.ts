import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { and, eq, gt, isNull, lt, ne, or } from "drizzle-orm";
import { configServer } from "../config";
import type { DB } from "../db/connection";
import { coreSessions } from "../db/schema";
import { withCacheFallback, type CacheClient } from "./redis";

export type SessionContext = { ip?: string | null; userAgent?: string | null };
export type RotatedSession = {
  sessionId: string;
  userId: number;
  refreshToken: string;
};
type SessionDeps = { db: DB; cache: CacheClient; now: () => Date };
type StoredSession = typeof coreSessions.$inferSelect;

const DAY_MS = 86_400_000;
const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const newSecret = () => randomBytes(48).toString("base64url");
export const sessionCacheKey = (sessionId: string) => `cs:session:${sessionId}`;
const refreshExpiry = (now: Date) =>
  new Date(now.getTime() + configServer.auth.refreshExpireIn * 1000);

const BROWSERS: [RegExp, string][] = [
  [/Edg\//, "Edge"],
  [/OPR\//, "Opera"],
  [/Firefox\//, "Firefox"],
  [/Chrome\//, "Chrome"],
  [/Safari\//, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/Android/, "Android"],
  [/iPhone|iPad/, "iOS"],
  [/Windows/, "Windows"],
  [/Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

export function deviceLabel(userAgent?: string | null): string | null {
  if (!userAgent) return null;
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];
  if (!browser && !system) return userAgent.slice(0, 120);
  return [browser, system].filter(Boolean).join(" en ");
}

export function parseRefreshToken(
  token: string,
): { sessionId: string; secret: string } | null {
  const separator = token.indexOf(".");
  if (separator <= 0 || separator === token.length - 1) return null;
  return {
    sessionId: token.slice(0, separator),
    secret: token.slice(separator + 1),
  };
}

function hashesMatch(expectedHex: string, actualHex: string): boolean {
  const expected = Buffer.from(expectedHex, "hex");
  const actual = Buffer.from(actualHex, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// Redis only absorbs the hot path: a verdict lives at most one access-token TTL.
async function remember(deps: SessionDeps, id: string, expiresAt: Date) {
  const remaining = Math.floor(
    (expiresAt.getTime() - deps.now().getTime()) / 1000,
  );
  const ttl = Math.max(
    1,
    Math.min(remaining, configServer.auth.accessExpireIn),
  );
  await withCacheFallback(
    () => deps.cache.set(sessionCacheKey(id), "1", ttl),
    () => undefined,
  );
}

async function forget(deps: SessionDeps, ids: string[]) {
  await withCacheFallback(
    async () => {
      await Promise.all(ids.map((id) => deps.cache.del(sessionCacheKey(id))));
    },
    () => undefined,
  );
}

async function createSession(
  deps: SessionDeps,
  userId: number,
  ctx: SessionContext = {},
) {
  const secret = newSecret();
  const [session] = await deps.db
    .insert(coreSessions)
    .values({
      id: randomUUID(),
      userId,
      refreshTokenHash: sha256(secret),
      device: deviceLabel(ctx.userAgent),
      ipAddress: ctx.ip ?? null,
      expiresAt: refreshExpiry(deps.now()),
    })
    .returning();
  await remember(deps, session.id, session.expiresAt);
  return { sessionId: session.id, refreshToken: `${session.id}.${secret}` };
}

async function findLiveSession(deps: SessionDeps, id: string) {
  const [session] = await deps.db
    .select()
    .from(coreSessions)
    .where(
      and(
        eq(coreSessions.id, id),
        isNull(coreSessions.revokedAt),
        gt(coreSessions.expiresAt, deps.now()),
      ),
    );
  return session ?? null;
}

async function replaceSecret(
  deps: SessionDeps,
  session: StoredSession,
  ctx: SessionContext,
) {
  const secret = newSecret();
  const now = deps.now();
  const [updated] = await deps.db
    .update(coreSessions)
    .set({
      refreshTokenHash: sha256(secret),
      lastUsedAt: now,
      expiresAt: refreshExpiry(now),
      ipAddress: ctx.ip ?? session.ipAddress,
      device: deviceLabel(ctx.userAgent) ?? session.device,
    })
    .where(
      and(
        eq(coreSessions.id, session.id),
        eq(coreSessions.refreshTokenHash, session.refreshTokenHash),
        isNull(coreSessions.revokedAt),
      ),
    )
    .returning();
  return updated ? { session: updated, secret } : null;
}

async function rotateSession(
  deps: SessionDeps,
  token: string,
  ctx: SessionContext = {},
): Promise<RotatedSession | null> {
  const parsed = parseRefreshToken(token);
  if (!parsed) return null;
  const session = await findLiveSession(deps, parsed.sessionId);
  if (!session) return null;
  const presented = sha256(parsed.secret);
  // A mismatching secret is an already rotated token: treat it as theft.
  const rotated = hashesMatch(session.refreshTokenHash, presented)
    ? await replaceSecret(deps, session, ctx)
    : null;
  if (!rotated) {
    await revokeSession(deps, session.id);
    return null;
  }
  await remember(deps, session.id, rotated.session.expiresAt);
  return {
    sessionId: session.id,
    userId: session.userId,
    refreshToken: `${session.id}.${rotated.secret}`,
  };
}

async function isSessionActive(deps: SessionDeps, id: string) {
  const cached = await withCacheFallback(
    () => deps.cache.get(sessionCacheKey(id)),
    () => null,
  );
  if (cached === "1") return true;
  const session = await findLiveSession(deps, id);
  if (!session) return false;
  await remember(deps, id, session.expiresAt);
  return true;
}

async function revokeSession(deps: SessionDeps, id: string) {
  await deps.db
    .update(coreSessions)
    .set({ revokedAt: deps.now() })
    .where(and(eq(coreSessions.id, id), isNull(coreSessions.revokedAt)));
  await forget(deps, [id]);
}

async function revokeUserSessions(
  deps: SessionDeps,
  userId: number,
  exceptId?: string,
) {
  const revoked = await deps.db
    .update(coreSessions)
    .set({ revokedAt: deps.now() })
    .where(
      and(
        eq(coreSessions.userId, userId),
        isNull(coreSessions.revokedAt),
        exceptId ? ne(coreSessions.id, exceptId) : undefined,
      ),
    )
    .returning({ id: coreSessions.id });
  await forget(
    deps,
    revoked.map((session) => session.id),
  );
  return revoked.length;
}

export function createSessionService(
  db: DB,
  cache: CacheClient,
  now: () => Date = () => new Date(),
) {
  const deps: SessionDeps = { db, cache, now };
  return {
    createSession: (userId: number, ctx?: SessionContext) =>
      createSession(deps, userId, ctx),
    rotateSession: (token: string, ctx?: SessionContext) =>
      rotateSession(deps, token, ctx),
    isSessionActive: (id: string) => isSessionActive(deps, id),
    revokeSession: (id: string) => revokeSession(deps, id),
    revokeUserSessions: (userId: number, exceptId?: string) =>
      revokeUserSessions(deps, userId, exceptId),
  };
}

export type SessionService = ReturnType<typeof createSessionService>;

export async function purgeExpiredSessions(
  db: DB,
  now: Date = new Date(),
): Promise<number> {
  const cutoff = new Date(
    now.getTime() - configServer.session.retentionDays * DAY_MS,
  );
  const removed = await db
    .delete(coreSessions)
    .where(
      or(
        lt(coreSessions.expiresAt, cutoff),
        lt(coreSessions.revokedAt, cutoff),
      ),
    )
    .returning({ id: coreSessions.id });
  console.log(`[Sessions] ${removed.length} sesión(es) eliminada(s)`);
  return removed.length;
}
