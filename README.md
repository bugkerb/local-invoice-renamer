# InvoiceRename Local (Open-Core Lite)

**100% Client-Side Batch PDF Invoice Auto-Renamer & Expense Exporter — 0 Bytes Uploaded.**

- **Live Interactive App (Free up to 5 PDFs/batch):** https://local-invoice-renamer.pages.dev
- **Pro Lifetime Unlock ($24 one-time — no monthly fees):** https://bugkerb.gumroad.com/l/local-invoice-renamer-pro (Direct Checkout: https://gumroad.com/checkout?product=ebigjp&quantity=1)

## Why Local-First Instead of Cloud Invoice Renamers?

Cloud tools like **Filently, Renomee AI, Renamer.ai, Dext, and Hubdoc** charge **$15–$49/month** and upload sensitive client invoices, tax IDs, and supplier amounts to third-party servers.

**InvoiceRename Local** parses invoices locally in your browser (`pdf.js`) with **zero server uploads** and works even with Wi-Fi turned off.

| Capability | Lite (MIT / Free Web Tier) | Pro ($24 One-Time Lifetime) |
|---|---|---|
| 100% Offline Browser Parsing (`0` bytes uploaded) | Yes | Yes |
| Extract Date, Vendor, Invoice #, Currency, Subtotal, Tax, Total | Yes | Yes |
| Live Editable Preview Table & Renamed `.zip` + `.csv` | Up to 5 PDFs/batch | **Unlimited batch size** |
| Custom Filename Templates (`{vendor}/{date}_{invoice_no}.pdf`) | Default template | **Full custom templates** |
| Duplicate Invoice Detector & Export Filtering | Preview badge | **Full duplicate filter** |
| Native Excel `.xlsx` Workbook (`=SUM()` formulas) | — | **Included** |
| Standalone Offline Desktop-in-Browser Bundle | — | **Included** |

## Quick Start (Lite Core Library & Tests)

```bash
git clone https://github.com/bugkerb/local-invoice-renamer.git
cd local-invoice-renamer
npm test
```

```js
import { extractInvoiceFields, formatInvoiceFilename } from "./src/invoice-parser.js";

const fields = extractInvoiceFields(`
  Stripe Billing Inc.
  Invoice Number: STR-2026-0841
  Invoice Date: 2026-12-03
  Subtotal: $120.00
  Tax: $8.40
  Total Due: USD 128.40
`);

console.log(formatInvoiceFilename(fields));
// -> 2026-12-03_Stripe-Billing-Inc_STR-2026-0841_USD128.40.pdf
```

## License

Core parser, ZIP builder, and CSV exporter in this repository are released under the [MIT License](./LICENSE).
