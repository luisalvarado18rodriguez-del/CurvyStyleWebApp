import type { Server } from "bun";
import { desc, eq, and } from "drizzle-orm";
import type { DB } from "../db/connection";
import { auditLog } from "../db/schema";

export type AuditEntry = {
  actorId?: number | null;
  action: string;
  entity: string;
  entityId?: string | number | null;
  data?: Record<string, unknown>;
  ip?: string | null;
};

// Writes one audit row. A failure here is logged but never undoes or blocks
// the action that was already done.
export async function audit(db: DB, entry: AuditEntry): Promise<void> {
  try {
    await db.insert(auditLog).values({
      actorId: entry.actorId ?? null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId == null ? null : String(entry.entityId),
      data: entry.data ?? null,
      ip: entry.ip ?? null,
    });
  } catch (error: unknown) {
    console.error("[Audit] No se pudo registrar", entry.action, error);
  }
}

export type IpResolver = (
  request: Request,
  server: Server<unknown> | null | undefined,
) => string | null;

export async function listAudit(
  db: DB,
  filter: { limit: number; offset: number; action?: string; actorId?: number },
) {
  return db
    .select()
    .from(auditLog)
    .where(
      and(
        filter.action ? eq(auditLog.action, filter.action) : undefined,
        filter.actorId ? eq(auditLog.actorId, filter.actorId) : undefined,
      ),
    )
    .orderBy(desc(auditLog.id))
    .limit(filter.limit)
    .offset(filter.offset);
}
