import { and, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { quotations, rfqs, suppliers } from "@/server/db/schema";
import { AppError } from "@/server/http/response";

export interface QuotationScoreRow {
  quotationId: string;
  quoteNumber: string;
  supplierId: string;
  supplierName: string;
  totalAmount: string;
  deliveryDays: number;
  paymentTerms: string;
  supplierRating: number;
  priceScore: number;
  deliveryScore: number;
  qualityScore: number;
  weightedScore: number;
  recommended: boolean;
}

export async function compareRfqQuotations(
  tenantId: string,
  rfqId: string,
  weights = { price: 0.55, delivery: 0.25, quality: 0.2 }
): Promise<{ rfq: typeof rfqs.$inferSelect; rankings: QuotationScoreRow[] }> {
  const [rfq] = await db
    .select()
    .from(rfqs)
    .where(and(eq(rfqs.tenantId, tenantId), eq(rfqs.id, rfqId)));

  if (!rfq) {
    throw new AppError(404, "NOT_FOUND", "RFQ not found");
  }

  const quoteRows = await db
    .select()
    .from(quotations)
    .where(and(eq(quotations.tenantId, tenantId), eq(quotations.rfqId, rfqId)));

  const supplierRows = await db
    .select()
    .from(suppliers)
    .where(eq(suppliers.tenantId, tenantId));

  const supplierMap = new Map(supplierRows.map((s) => [s.id, s]));

  if (!quoteRows.length) {
    return { rfq, rankings: [] };
  }

  const minPrice = Math.min(...quoteRows.map((q) => Number(q.totalAmount)));
  const minDelivery = Math.min(...quoteRows.map((q) => q.deliveryDays));

  const scored: QuotationScoreRow[] = quoteRows.map((q) => {
    const sup = supplierMap.get(q.supplierId);
    const totalNum = Math.max(Number(q.totalAmount), 0.01);
    const priceScore = Number(((minPrice / totalNum) * 100).toFixed(1));
    const deliveryScore = Number(
      ((minDelivery / Math.max(q.deliveryDays, 1)) * 100).toFixed(1)
    );
    const ratingNum = Number(sup?.rating || 4.0);
    const qualityScore = Number(((ratingNum / 5) * 100).toFixed(1));
    const weightedScore = Number(
      (
        priceScore * weights.price +
        deliveryScore * weights.delivery +
        qualityScore * weights.quality
      ).toFixed(1)
    );

    return {
      quotationId: q.id,
      quoteNumber: q.quoteNumber,
      supplierId: q.supplierId,
      supplierName: sup?.name || q.supplierId,
      totalAmount: q.totalAmount,
      deliveryDays: q.deliveryDays,
      paymentTerms: q.paymentTerms,
      supplierRating: ratingNum,
      priceScore,
      deliveryScore,
      qualityScore,
      weightedScore,
      recommended: false,
    };
  });

  scored.sort((a, b) => b.weightedScore - a.weightedScore);
  if (scored.length > 0) {
    scored[0].recommended = true;
  }

  return { rfq, rankings: scored };
}
