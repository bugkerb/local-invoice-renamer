import { createZip } from "./zip-builder.js";

function csvCell(val) {
  let s = String(val ?? "");
  const isPureNegativeNumber = /^-\d+(?:\.\d+)?$/.test(s.trim());
  if (!isPureNegativeNumber && /^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildExpensesCsv(records) {
  const headers = [
    "Date",
    "Vendor",
    "Invoice Number",
    "Currency",
    "Subtotal",
    "Tax",
    "Total",
    "Duplicate Status",
    "Original Filename",
    "Renamed Filename"
  ];

  const rows = [headers.map(csvCell).join(",")];
  for (const r of records) {
    rows.push([
      r.date || "",
      r.vendor || "",
      r.invoiceNo || "",
      r.currency || "",
      r.subtotal || "",
      r.tax || "",
      r.total || "",
      r.isDuplicate ? `DUPLICATE (${r.duplicateReason || "match"})` : "UNIQUE",
      r.originalName || "",
      r.renamedName || ""
    ].map(csvCell).join(","));
  }

  return "\uFEFF" + rows.join("\r\n") + "\r\n";
}

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colLetter(idx) {
  let s = "";
  let n = idx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function strCell(ref, value, styleIndex = 0) {
  return `<c r="${ref}" t="inlineStr" s="${styleIndex}"><is><t>${escapeXml(value)}</t></is></c>`;
}

function numCell(ref, value, styleIndex = 2) {
  const n = Number(value);
  if (!Number.isFinite(n) || value === "" || value === null || value === undefined) {
    return `<c r="${ref}" s="${styleIndex}"/>`;
  }
  return `<c r="${ref}" s="${styleIndex}"><v>${n}</v></c>`;
}

function formulaCell(ref, formula, styleIndex = 3) {
  return `<c r="${ref}" s="${styleIndex}"><f>${escapeXml(formula)}</f></c>`;
}

export function buildExpensesXlsx(records) {
  const headers = [
    "Date",
    "Vendor",
    "Invoice Number",
    "Currency",
    "Subtotal",
    "Tax",
    "Total",
    "Duplicate Status",
    "Original Filename",
    "Renamed Filename"
  ];

  const rowsXml = [];
  rowsXml.push(
    `<row r="1">${headers.map((h, c) => strCell(`${colLetter(c)}1`, h, 1)).join("")}</row>`
  );

  records.forEach((r, idx) => {
    const rowNum = idx + 2;
    const cells = [
      strCell(`A${rowNum}`, r.date || "", 0),
      strCell(`B${rowNum}`, r.vendor || "", 0),
      strCell(`C${rowNum}`, r.invoiceNo || "", 0),
      strCell(`D${rowNum}`, r.currency || "", 0),
      numCell(`E${rowNum}`, r.subtotal, 2),
      numCell(`F${rowNum}`, r.tax, 2),
      numCell(`G${rowNum}`, r.total, 2),
      strCell(`H${rowNum}`, r.isDuplicate ? "DUPLICATE" : "UNIQUE", 0),
      strCell(`I${rowNum}`, r.originalName || "", 0),
      strCell(`J${rowNum}`, r.renamedName || "", 0)
    ];
    rowsXml.push(`<row r="${rowNum}">${cells.join("")}</row>`);
  });

  if (records.length > 0) {
    const lastDataRow = records.length + 1;
    const uniqueCount = records.filter((r) => !r.isDuplicate).length;
    const currencies = [...new Set(records.map((r) => String(r.currency || "").trim().toUpperCase()).filter(Boolean))];

    if (currencies.length > 1) {
      let currentRow = records.length + 2;
      for (const cur of currencies) {
        rowsXml.push(
          `<row r="${currentRow}">` +
            strCell(`A${currentRow}`, `SUBTOTAL (${cur})`, 3) +
            strCell(`B${currentRow}`, `Unique ${cur} invoices`, 3) +
            strCell(`D${currentRow}`, cur, 3) +
            formulaCell(`E${currentRow}`, `SUMIFS(E2:E${lastDataRow},H2:H${lastDataRow},"UNIQUE",D2:D${lastDataRow},"${cur}")`, 4) +
            formulaCell(`F${currentRow}`, `SUMIFS(F2:F${lastDataRow},H2:H${lastDataRow},"UNIQUE",D2:D${lastDataRow},"${cur}")`, 4) +
            formulaCell(`G${currentRow}`, `SUMIFS(G2:G${lastDataRow},H2:H${lastDataRow},"UNIQUE",D2:D${lastDataRow},"${cur}")`, 4) +
          `</row>`
        );
        currentRow++;
      }
      rowsXml.push(
        `<row r="${currentRow}">` +
          strCell(`A${currentRow}`, "MIXED CURRENCIES", 3) +
          strCell(`B${currentRow}`, `Excluded ${records.length - uniqueCount} duplicate(s); currencies (${currencies.join(", ")}) are not summed together`, 3) +
        `</row>`
      );
    } else {
      const sumRow = records.length + 2;
      rowsXml.push(
        `<row r="${sumRow}">` +
          strCell(`A${sumRow}`, "TOTAL (UNIQUE)", 3) +
          strCell(`B${sumRow}`, `${uniqueCount} unique / ${records.length} total`, 3) +
          strCell(`D${sumRow}`, currencies[0] || "", 3) +
          formulaCell(`E${sumRow}`, `SUMIF(H2:H${lastDataRow},"UNIQUE",E2:E${lastDataRow})`, 4) +
          formulaCell(`F${sumRow}`, `SUMIF(H2:H${lastDataRow},"UNIQUE",F2:F${lastDataRow})`, 4) +
          formulaCell(`G${sumRow}`, `SUMIF(H2:H${lastDataRow},"UNIQUE",G2:G${lastDataRow})`, 4) +
        `</row>`
      );
    }
  }

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="13" customWidth="1"/>
    <col min="2" max="2" width="26" customWidth="1"/>
    <col min="3" max="3" width="18" customWidth="1"/>
    <col min="4" max="4" width="10" customWidth="1"/>
    <col min="5" max="7" width="14" customWidth="1"/>
    <col min="8" max="8" width="14" customWidth="1"/>
    <col min="9" max="10" width="36" customWidth="1"/>
  </cols>
  <sheetData>${rowsXml.join("")}</sheetData>
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0.00"/>
  </numFmts>
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="164" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>
  </cellXfs>
</styleSheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Expenses" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return createZip([
    { name: "[Content_Types].xml", data: contentTypesXml },
    { name: "_rels/.rels", data: relsXml },
    { name: "xl/workbook.xml", data: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", data: workbookRelsXml },
    { name: "xl/styles.xml", data: stylesXml },
    { name: "xl/worksheets/sheet1.xml", data: sheetXml }
  ]);
}
