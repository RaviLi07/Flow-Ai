import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { ensureDatabaseReady } from "@/server/db/migrate";
import { passwordResetTokens, users } from "@/server/db/schema";
import { hashOpaqueToken } from "@/server/auth/password";
import { handleRouteError, ok } from "@/server/http/response";
import { makeId } from "@/server/modules/shared/doc-number";

const ForgotSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const { email } = ForgotSchema.parse(await req.json());
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (user) {
      const rawToken = crypto.randomBytes(24).toString("hex");
      await db.insert(passwordResetTokens).values({
        id: makeId("rst"),
        userId: user.id,
        tokenHash: hashOpaqueToken(rawToken),
        expiresAt: new Date(Date.now() + 3600_000),
      });
    }

    // Never leak whether email exists
    return ok({
      message: "If an account exists for that email, reset instructions have been issued.",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
