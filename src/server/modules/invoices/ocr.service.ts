export interface OcrExtractedInvoice {
  invoiceNumber: string;
  poNumber: string | null;
  invoiceDate: string;
  dueDate: string;
  subtotal: string;
  taxAmount: string;
  totalAmount: string;
  confidence: number;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
  }>;
}

export function extractInvoiceFromText(rawText: string): OcrExtractedInvoice {
  const invMatch = rawText.match(/(?:invoice\s*(?:no|#|number)?[:\s]*)([A-Z0-9-]{4,})/i);
  const poMatch = rawText.match(/(?:po\s*(?:no|#|number)?[:\s]*)(PO-[A-Z0-9-]+)/i);
  const dateMatch = rawText.match(/(?:date[:\s]*)(\d{4}-\d{2}-\d{2})/i);
  const dueMatch = rawText.match(/(?:due\s*date[:\s]*)(\d{4}-\d{2}-\d{2})/i);
  const subtotalMatch = rawText.match(/(?:subtotal[:\s]*\$?)([\d,]+(?:\.\d{1,2})?)/i);
  const taxMatch = rawText.match(/(?:tax[:\s]*\$?)([\d,]+(?:\.\d{1,2})?)/i);
  const totalMatch = rawText.match(/(?:total(?:\s*due)?[:\s]*\$?)([\d,]+(?:\.\d{1,2})?)/i);

  const cleanNum = (val?: string) => (val ? Number(val.replace(/,/g, "")).toFixed(2) : "0.00");

  const subtotal = subtotalMatch ? cleanNum(subtotalMatch[1]) : totalMatch ? cleanNum(totalMatch[1]) : "0.00";
  const taxAmount = taxMatch ? cleanNum(taxMatch[1]) : "0.00";
  const totalAmount = totalMatch
    ? cleanNum(totalMatch[1])
    : (Number(subtotal) + Number(taxAmount)).toFixed(2);

  const lineItems: Array<{ description: string; quantity: number; unitPrice: number }> = [];
  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    const itemMatch = line.match(/^[-*]?\s*(.+?)\s+(\d+(?:\.\d+)?)\s*(?:x|@)\s*\$?([\d,]+(?:\.\d{1,2})?)/i);
    if (itemMatch) {
      lineItems.push({
        description: itemMatch[1].trim(),
        quantity: Number(itemMatch[2]),
        unitPrice: Number(itemMatch[3].replace(/,/g, "")),
      });
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const dueDefault = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

  let foundFields = 0;
  if (invMatch) foundFields += 1;
  if (poMatch) foundFields += 1;
  if (totalMatch || subtotalMatch) foundFields += 1;
  if (lineItems.length > 0) foundFields += 1;

  return {
    invoiceNumber: invMatch?.[1] || `INV-OCR-${Date.now().toString().slice(-5)}`,
    poNumber: poMatch?.[1] || null,
    invoiceDate: dateMatch?.[1] || today,
    dueDate: dueMatch?.[1] || dueDefault,
    subtotal,
    taxAmount,
    totalAmount,
    confidence: Number((0.62 + foundFields * 0.09).toFixed(2)),
    lineItems,
  };
}
