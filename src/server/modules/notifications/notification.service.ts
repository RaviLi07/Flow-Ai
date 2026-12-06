import { and, desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { notifications } from "@/server/db/schema";
import { makeId } from "@/server/modules/shared/doc-number";

export async function createNotification(params: {
  tenantId: string;
  userId?: string | null;
  title: string;
  body: string;
  category?: string;
}) {
  await db.insert(notifications).values({
    id: makeId("not"),
    tenantId: params.tenantId,
    userId: params.userId ?? null,
    title: params.title,
    body: params.body,
    category: params.category ?? "INFO",
    isRead: false,
  });
}

export async function listNotifications(tenantId: string) {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.tenantId, tenantId))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
}

export async function markNotificationRead(tenantId: string, id: string) {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.tenantId, tenantId), eq(notifications.id, id)));
}
