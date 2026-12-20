const MONTHS = {
  jan: "01", january: "01",
  feb: "02", february: "02",
  mar: "03", march: "03",
  apr: "04", april: "04",
  may: "05",
  jun: "06", june: "06",
  jul: "07", july: "07",
  aug: "08", august: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10",
  nov: "11", november: "11",
  dec: "12", december: "12"
};

const GENERIC_VENDOR_LINE = /^(tax\s+)?invoice$|^receipt$|^credit\s+note$|^statement$|^bill\s+to\b|^ship\s+to\b|^sold\s+to\b|^customer\b|^client\b|^date\b|^due\s+date\b|^page\s+\d+|^description\b|^qty\b|^quantity\b|^unit\s+price\b|^amount\b|^subtotal\b|^total\b|^tax\b|^vat\b|^gst\b|^payment\b|^bank\b|^account\b|^remit\s+to\b|^thank\s+you\b/i;

function pad2(n) {
  return String(n).padStart(2, "0");
}

function isValidYmd(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function normalizeDateString(raw) {
  if (!raw) return "";
  const s = raw.trim();

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m && isValidYmd(m[1], m[2], m[3])) {
    return `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`;
  }

  // Month DD, YYYY (e.g., Dec 18, 2026)
  m = s.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const mon = MONTHS[m[1].toLowerCase()];
    if (mon && isValidYmd(m[3], mon, m[2])) {
      return `${m[3]}-${mon}-${pad2(m[2])}`;
    }
  }

  // DD Month YYYY (e.g., 18 Dec 2026)
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(\d{4})$/);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase()];
    if (mon && isValidYmd(m[3], mon, m[1])) {
      return `${m[3]}-${mon}-${pad2(m[1])}`;
    }
  }

  // DD/MM/YYYY, MM/DD/YYYY, DD-MM-YYYY, DD.MM.YYYY
  m = s.match(/^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[3]);
    const sep = m[2];
    const y = m[4];
    if (a > 12 && isValidYmd(y, b, a)) return `${y}-${pad2(b)}-${pad2(a)}`;
    if (b > 12 && isValidYmd(y, a, b)) return `${y}-${pad2(a)}-${pad2(b)}`;
    // Dot-separated is almost always DD.MM.YYYY; slash defaults to MM/DD/YYYY unless unambiguous
    if (sep === "." && isValidYmd(y, b, a)) return `${y}-${pad2(b)}-${pad2(a)}`;
    if (isValidYmd(y, a, b)) return `${y}-${pad2(a)}-${pad2(b)}`;
    if (isValidYmd(y, b, a)) return `${y}-${pad2(b)}-${pad2(a)}`;
  }

  return "";
}

function extractDate(lines) {
  const datePatterns = [
    /(\d{4}[-/.]\d{1,2}[-/.]\d{1,2})/,
    /([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})/,
    /(\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4})/,
    /(\d{1,2}[/.-]\d{1,2}[/.-]\d{4})/
  ];

  const priorityLabel = /(?:invoice\s*date|date\s*of\s*issue|issue\s*date|issued(?:\s+on)?|billing\s*date|receipt\s*date|tax\s*date)\s*[:#-]?\s*(.+)/i;
  const genericDateLabel = /^(?:date)\s*[:#-]?\s*(.+)/i;

  for (const line of lines) {
    const m = line.match(priorityLabel);
    if (m) {
      for (const p of datePatterns) {
        const dm = m[1].match(p);
        if (dm) {
          const norm = normalizeDateString(dm[1]);
          if (norm) return norm;
        }
      }
    }
  }

  for (const line of lines) {
    if (/\bdue\s*date\b/i.test(line)) continue;
    const m = line.match(genericDateLabel) || line.match(/\bdate\s*[:#-]\s*(.+)/i);
    if (m) {
      for (const p of datePatterns) {
        const dm = m[1].match(p);
        if (dm) {
          const norm = normalizeDateString(dm[1]);
          if (norm) return norm;
        }
      }
    }
  }

  for (const line of lines) {
    if (/\bdue\s*date\b/i.test(line)) continue;
    for (const p of datePatterns) {
      const dm = line.match(p);
      if (dm) {
        const norm = normalizeDateString(dm[1]);
        if (norm) return norm;
      }
    }
  }

  return "";
}

function cleanVendorCandidate(raw) {
  return raw
    .replace(/\s+/g, " ")
    .replace(/^[-:|•\s]+|[-:|•\s]+$/g, "")
    .trim();
}

function extractVendor(lines, fallbackFilename = "") {
  const labeled = /(?:from|vendor|supplier|merchant|billed\s+by|issued\s+by|seller|company)\s*[:#-]\s*(.+)/i;
  for (const line of lines) {
    const m = line.match(labeled);
    if (m) {
      const candidate = cleanVendorCandidate(m[1]);
      if (candidate.length >= 2 && !GENERIC_VENDOR_LINE.test(candidate)) {
        return candidate;
      }
    }
  }

  for (const line of lines.slice(0, 12)) {
    const cleaned = cleanVendorCandidate(line)
      .replace(/\s+(?:TAX\s+)?INVOICE(?:\s+#.*)?$/i, "")
      .trim();
    if (!cleaned || cleaned.length < 2 || cleaned.length > 64) continue;
    if (GENERIC_VENDOR_LINE.test(cleaned)) continue;
    if (/^\d[\d\s\-().+/]+$/.test(cleaned)) continue;
    if (/@|https?:\/\/|^www\./i.test(cleaned)) continue;
    if (/\b(?:street|st\.|ave\.|road|rd\.|blvd|suite|ste\.|floor|zip|postal)\b/i.test(cleaned)) continue;
    if (/^(?:date|invoice\s*(?:no|num|number|#)|inv\s*#|ref\b)/i.test(cleaned)) continue;
    return cleaned;
  }

  if (fallbackFilename) {
    const base = fallbackFilename.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
    if (base) return base;
  }
  return "Unknown Vendor";
}

function extractInvoiceNumber(lines) {
  const patterns = [
    /(?:invoice\s*(?:number|num|no\.?|#)|inv\s*(?:number|no\.?|#)|receipt\s*(?:number|no\.?|#)|tax\s*invoice\s*(?:no\.?|#)|document\s*(?:no\.?|#))\s*[:#-]?\s*([A-Z0-9][A-Z0-9\-/_]{1,30})/i,
    /\b(?:INV|REC|BILL|DOC)[-#/]([A-Z0-9][A-Z0-9\-/_]{1,24})\b/i,
    /#\s*([A-Z0-9]{2,}[A-Z0-9\-]{1,20})\b/
  ];

  for (const line of lines) {
    for (let i = 0; i < patterns.length; i++) {
      const m = line.match(patterns[i]);
      if (m) {
        const val = i === 1 ? m[0].trim() : m[1].trim();
        if (val.length >= 2 && !/^(?:date|total|due|usd|eur|thb|gbp)$/i.test(val)) {
          return val;
        }
      }
    }
  }
  return "";
}

function detectCurrency(text) {
  const explicit = text.match(/\b(USD|THB|EUR|GBP|SGD|AUD|CAD|JPY)\b/);
  if (explicit) return explicit[1];
  if (/฿|บาท/.test(text)) return "THB";
  if (/€/.test(text)) return "EUR";
  if (/£/.test(text)) return "GBP";
  if (/¥/.test(text)) return "JPY";
  if (/\$/.test(text)) return "USD";
  return "";
}

function parseMoneyAmount(str) {
  if (!str) return null;
  let cleaned = str.replace(/[^\d.,-]/g, "");
  if (!cleaned || !/\d/.test(cleaned)) return null;

  // Handle European decimal comma like 1.234,56 or 49,90
  if (/,\d{2}$/.test(cleaned) && (!cleaned.includes(".") || cleaned.lastIndexOf(",") > cleaned.lastIndexOf("."))) {
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    cleaned = cleaned.replace(/,/g, "");
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return num.toFixed(2);
}

function findAmountOnLines(lines, labelRegex, excludeRegex = null) {
  const amountToken = /(?:(?:USD|THB|EUR|GBP|SGD|AUD|CAD|JPY|[$฿€£¥])\s*([0-9]{1,3}(?:[.,][0-9]{3})*(?:[.,][0-9]{2})?|[0-9]+(?:[.,][0-9]{2})?)|([0-9]{1,3}(?:[.,][0-9]{3})*[.,][0-9]{2}|[0-9]+[.,][0-9]{2}))(?![0-9])/gi;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (excludeRegex && excludeRegex.test(line)) continue;
    if (!labelRegex.test(line)) continue;
    const matches = [...line.matchAll(amountToken)].filter((m) => {
      const end = m.index + m[0].length;
      return !/^\s*%/.test(line.slice(end));
    });
    if (matches.length > 0) {
      const last = matches[matches.length - 1];
      const parsed = parseMoneyAmount(last[1] || last[2]);
      if (parsed !== null) return parsed;
    }
  }
  return "";
}

export function hasMathMismatch(subtotal, tax, total) {
  if (subtotal === "" || subtotal == null || tax === "" || tax == null || total === "" || total == null) {
    return false;
  }
  const s = Number(subtotal);
  const tx = Number(tax);
  const tot = Number(total);
  if (!Number.isFinite(s) || !Number.isFinite(tx) || !Number.isFinite(tot)) return false;
  return Math.abs(s + tx - tot) > 0.02;
}

export function extractInvoiceFields(rawText, fallbackFilename = "") {
  const text = String(rawText || "").replace(/\r\n?/g, "\n");
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const date = extractDate(lines);
  const vendor = extractVendor(lines, fallbackFilename);
  const invoiceNo = extractInvoiceNumber(lines);
  const currency = detectCurrency(text);
  const subtotal = findAmountOnLines(lines, /\b(?:sub\s*-?\s*total|net\s+amount|amount\s+before\s+tax)\b/i);
  const tax = findAmountOnLines(lines, /\b(?:tax|vat|gst|sales\s+tax|hst)\b/i, /\btax\s+(?:id|no|number|invoice|registration)\b/i);

  let total = findAmountOnLines(
    lines,
    /\b(?:grand\s+total|total\s+due|amount\s+due|balance\s+due|total\s+amount|total\s+paid|invoice\s+total)\b/i,
    /\bsub\s*-?\s*total\b/i
  );
  if (!total) {
    total = findAmountOnLines(lines, /\btotal\b/i, /\bsub\s*-?\s*total\b/i);
  }

  let hits = 0;
  if (date) hits++;
  if (vendor && vendor !== "Unknown Vendor") hits++;
  if (invoiceNo) hits++;
  if (total) hits++;

  const confidence = hits >= 4 ? "high" : hits >= 2 ? "medium" : "low";
  const mathMismatch = hasMathMismatch(subtotal, tax, total);

  return {
    date,
    vendor,
    invoiceNo,
    currency,
    subtotal,
    tax,
    total,
    mathMismatch,
    confidence
  };
}

export function sanitizeFilenamePart(value, fallback = "NA") {
  const str = String(value || "")
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_.]+|[-_.]+$/g, "");
  return (str || fallback).slice(0, 60);
}

export function formatInvoiceFilename(fields, template = "{date}_{vendor}_{invoice_no}_{total}.pdf", usedNames = new Set()) {
  const originalBase = sanitizeFilenamePart((fields.originalName || "invoice").replace(/\.pdf$/i, ""), "invoice");
  const totalWithCurrency = fields.total
    ? `${fields.currency ? fields.currency : ""}${fields.total}`
    : "0.00";

  const tokens = {
    "{date}": sanitizeFilenamePart(fields.date, "undated"),
    "{vendor}": sanitizeFilenamePart(fields.vendor, "Unknown-Vendor"),
    "{invoice_no}": sanitizeFilenamePart(fields.invoiceNo, "NO-INV"),
    "{total}": sanitizeFilenamePart(totalWithCurrency, "0.00"),
    "{currency}": sanitizeFilenamePart(fields.currency, "CUR"),
    "{subtotal}": sanitizeFilenamePart(fields.subtotal, "0.00"),
    "{tax}": sanitizeFilenamePart(fields.tax, "0.00"),
    "{original_name}": originalBase
  };

  let name = String(template || "{date}_{vendor}_{invoice_no}_{total}.pdf").trim();
  for (const [token, val] of Object.entries(tokens)) {
    name = name.split(token).join(val);
  }

  name = name
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/_+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "");

  if (!name.toLowerCase().endsWith(".pdf")) {
    name = `${name}.pdf`;
  }

  let candidate = name;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const stem = name.slice(0, -4);
    candidate = `${stem}_${counter}.pdf`;
    counter++;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

export function detectDuplicates(records) {
  const seenByInv = new Map();
  const seenByComposite = new Map();
  const duplicates = [];

  const enriched = records.map((rec, index) => {
    const vendorKey = String(rec.vendor || "").trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
    const invKey = String(rec.invoiceNo || "").trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
    const compKey = `${rec.date || ""}|${vendorKey}|${rec.total || ""}`;

    let duplicateOf = null;
    let duplicateReason = "";

    if (vendorKey && invKey) {
      const key = `${vendorKey}::${invKey}`;
      if (seenByInv.has(key)) {
        duplicateOf = seenByInv.get(key);
        duplicateReason = `Duplicate invoice # (${rec.invoiceNo})`;
      } else {
        seenByInv.set(key, index);
      }
    }

    if (duplicateOf === null && rec.date && vendorKey && rec.total) {
      if (seenByComposite.has(compKey)) {
        duplicateOf = seenByComposite.get(compKey);
        duplicateReason = `Duplicate date + vendor + total`;
      } else {
        seenByComposite.set(compKey, index);
      }
    }

    if (duplicateOf !== null) {
      duplicates.push({ index, duplicateOf, reason: duplicateReason });
    }

    return {
      ...rec,
      isDuplicate: duplicateOf !== null,
      duplicateOf,
      duplicateReason
    };
  });

  return {
    records: enriched,
    duplicateCount: duplicates.length,
    duplicates
  };
}
