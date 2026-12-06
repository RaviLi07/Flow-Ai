import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/server/auth/guard";
import { generateAnalyticsExcel } from "@/server/modules/analytics/export.service";
import { handleRouteError } from "@/server/http/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth(req, "analytics:read");
    const buffer = await generateAnalyticsExcel(session.tenantId);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="procureflow-analytics.xlsx"',
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
