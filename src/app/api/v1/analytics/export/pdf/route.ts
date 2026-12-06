import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { generateAnalyticsPdf } from "@/server/modules/analytics/export.service";
import { handleRouteError } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "analytics:read");
    const buffer = await generateAnalyticsPdf(session.tenantId);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="procureflow-analytics.pdf"',
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
