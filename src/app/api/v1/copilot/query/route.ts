import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/server/auth/guard";
import { runCopilotQuery } from "@/server/modules/copilot/copilot.service";
import { handleRouteError, ok } from "@/server/http/response";

const QuerySchema = z.object({
  prompt: z.string().trim().min(2).max(1000),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(req, "copilot:query");
    const { prompt } = QuerySchema.parse(await req.json());
    const result = await runCopilotQuery(session.tenantId, prompt);
    return ok(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
