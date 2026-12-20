import test from "node:test";
import assert from "node:assert/strict";
import { extractInvoiceFields, formatInvoiceFilename, detectDuplicates } from "../src/invoice-parser.js";
import { createZip } from "../src/zip-builder.js";

test("extracts invoice fields and builds renamed filename + zip", () => {
  const fields = extractInvoiceFields(`
    Stripe Billing Inc.
    Invoice Number: STR-2026-0841
    Invoice Date: 2026-12-03
    Subtotal: $120.00
    Tax: $8.40
    Total Due: USD 128.40
  `);
  assert.equal(fields.date, "2026-12-03");
  assert.equal(fields.vendor, "Stripe Billing Inc.");
  assert.equal(fields.invoiceNo, "STR-2026-0841");
  assert.equal(fields.total, "128.40");

  const filename = formatInvoiceFilename(fields);
  assert.equal(filename, "2026-12-03_Stripe-Billing-Inc_STR-2026-0841_USD128.40.pdf");

  const dedup = detectDuplicates([fields, fields]);
  assert.equal(dedup.duplicateCount, 1);

  const zip = createZip([{ name: filename, data: "%PDF-1.4\n" }]);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
});
