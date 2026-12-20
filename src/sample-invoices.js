function escapePdfText(str) {
  return String(str)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export function buildSimplePdfBytes(lines) {
  const contentOps = ["BT", "/F1 11 Tf", "54 750 Td", "16 TL"];
  lines.forEach((line, idx) => {
    const escaped = escapePdfText(line);
    if (idx === 0) {
      contentOps.push(`(${escaped}) Tj`);
    } else {
      contentOps.push(`T* (${escaped}) Tj`);
    }
  });
  contentOps.push("ET");
  const streamBody = contentOps.join("\n");

  const encoder = new TextEncoder();
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${encoder.encode(streamBody).length} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).length);
    pdf += obj;
  }

  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(pdf);
}

export const SAMPLE_INVOICE_DEFS = [
  {
    filename: "scan_001.pdf",
    lines: [
      "Stripe Billing Inc.",
      "TAX INVOICE",
      "Invoice Number: STR-2026-0841",
      "Invoice Date: 2026-12-03",
      "Bill To: Siam Studio Co., Ltd.",
      "Description: Monthly Payment Processing & Radar",
      "Subtotal: $120.00",
      "Tax: $8.40",
      "Total Due: USD 128.40"
    ]
  },
  {
    filename: "IMG_20261205_991.pdf",
    lines: [
      "Amazon Web Services, Inc.",
      "INVOICE",
      "Invoice #: AWS-884120",
      "Issue Date: Dec 05, 2026",
      "Account: Production Edge Cluster",
      "Subtotal: $42.50",
      "VAT: $2.98",
      "Amount Due: $45.48"
    ]
  },
  {
    filename: "download(4).pdf",
    lines: [
      "Figma Organization",
      "Receipt",
      "Receipt #: FIG-2026-3109",
      "Date: 11/12/2026",
      "3 Full Design Seats - Annual Monthly",
      "Subtotal: $45.00",
      "Sales Tax: $3.15",
      "Grand Total: USD 48.15"
    ]
  },
  {
    filename: "invoice_final_v2.pdf",
    lines: [
      "Bangkok Creative Studio Ltd.",
      "TAX INVOICE",
      "Invoice No: BKK-2026-019",
      "Invoice Date: 15 Dec 2026",
      "UI Iconography & Brand Kit",
      "Subtotal: THB 4,500.00",
      "VAT 7%: THB 315.00",
      "Total Amount: THB 4,815.00"
    ]
  },
  {
    filename: "scan_001_copy.pdf",
    lines: [
      "Stripe Billing Inc.",
      "TAX INVOICE",
      "Invoice Number: STR-2026-0841",
      "Invoice Date: 2026-12-03",
      "Bill To: Siam Studio Co., Ltd.",
      "Description: Monthly Payment Processing & Radar",
      "Subtotal: $120.00",
      "Tax: $8.40",
      "Total Due: USD 128.40"
    ]
  }
];

export function generateSampleInvoiceFiles() {
  return SAMPLE_INVOICE_DEFS.map((item) => ({
    name: item.filename,
    bytes: buildSimplePdfBytes(item.lines),
    textPreview: item.lines.join("\n")
  }));
}
