import PDFDocument from "pdfkit";

export interface PoPdfData {
  poNumber: string;
  revision: number;
  status: string;
  companyName: string;
  companyAddress: string;
  supplierName: string;
  supplierEmail: string;
  paymentTerms: string;
  expectedDelivery: string;
  totalAmount: string;
  notes?: string | null;
  items: Array<{
    description: string;
    quantityOrdered: string;
    unit: string;
    unitPrice: string;
    lineTotal: string;
  }>;
}

export async function generatePurchaseOrderPdf(data: PoPdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(20).fillColor("#0f172a").text("PURCHASE ORDER", { align: "left" });
    doc
      .fontSize(10)
      .fillColor("#475569")
      .text(`${data.poNumber}  |  Revision ${data.revision}  |  Status: ${data.status}`);
    doc.moveDown(1.2);

    doc.fontSize(11).fillColor("#0f172a").text("Buyer", { continued: false });
    doc.fontSize(10).fillColor("#334155").text(data.companyName);
    doc.text(data.companyAddress || "Headquarters");
    doc.moveDown(0.8);

    doc.fontSize(11).fillColor("#0f172a").text("Supplier");
    doc.fontSize(10).fillColor("#334155").text(`${data.supplierName} (${data.supplierEmail})`);
    doc.text(`Payment Terms: ${data.paymentTerms}   |   Expected Delivery: ${data.expectedDelivery || "TBD"}`);
    doc.moveDown(1.2);

    // Table header
    doc.fontSize(10).fillColor("#0f172a").text("Line Items", { underline: true });
    doc.moveDown(0.4);

    for (const item of data.items) {
      doc
        .fontSize(9.5)
        .fillColor("#1e293b")
        .text(
          `${item.description}  —  ${item.quantityOrdered} ${item.unit} × $${item.unitPrice}  =  $${item.lineTotal}`
        );
    }

    doc.moveDown(1);
    doc.fontSize(12).fillColor("#0f172a").text(`Total Amount: $${data.totalAmount} USD`, {
      align: "right",
    });

    if (data.notes) {
      doc.moveDown(1);
      doc.fontSize(9).fillColor("#475569").text(`Notes: ${data.notes}`);
    }

    doc.end();
  });
}
