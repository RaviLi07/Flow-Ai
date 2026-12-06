import { desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { auditLogs } from "@/server/db/schema";
import { makeId } from "@/server/modules/shared/doc-number";

export async function recordAudit(params: {
  tenantId: string;
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  await db.insert(auditLogs).values({
    id: makeId("aud"),
    tenantId: params.tenantId,
    actorId: params.actorId ?? null,
    actorEmail: params.actorEmail ?? null,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId ?? null,
    metadata: params.metadata ?? {},
  });
}

export async function listAuditLogs(tenantId: string, limit = 100) {
  return db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.tenantId, tenantId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}
