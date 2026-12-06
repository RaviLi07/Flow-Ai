import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/server/auth/guard";
import { extractInvoiceFromText } from "@/server/modules/invoices/ocr.service";
import { handleRouteError, ok } from "@/server/http/response";

const OcrSchema = z.object({
  rawText: z.string().min(5).max(15_000),
});

export async function POST(req: NextRequest) {
  try {
    await requireAuth(req, "invoices:manage");
    const { rawText } = OcrSchema.parse(await req.json());
    const extracted = extractInvoiceFromText(rawText);
    return ok(extracted);
  } catch (err) {
    return handleRouteError(err);
  }
}
