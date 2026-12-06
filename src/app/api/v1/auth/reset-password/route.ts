import { NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { passwordResetTokens, users } from "@/server/db/schema";
import { hashOpaqueToken, hashPassword } from "@/server/auth/password";
import { AppError, handleRouteError, ok } from "@/server/http/response";

const ResetSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const body = ResetSchema.parse(await req.json());
    const tokenHash = hashOpaqueToken(body.token);

    const [record] = await db
      .select()
      .from(passwordResetTokens)
      .where(and(eq(passwordResetTokens.tokenHash, tokenHash), isNull(passwordResetTokens.usedAt)))
      .limit(1);

    if (!record || record.expiresAt < new Date()) {
      throw new AppError(400, "INVALID_TOKEN", "Reset token is invalid or expired");
    }

    const passwordHash = await hashPassword(body.newPassword);
    await db.update(users).set({ passwordHash }).where(eq(users.id, record.userId));
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, record.id));

    return ok({ reset: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
