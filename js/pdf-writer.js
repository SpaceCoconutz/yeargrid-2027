// Minimal, standards-compliant Vector PDF 1.4 writer (multi-page, RGB color, Helvetica & Courier Type 1 fonts)

function hexToRgb01(hex) {
  const clean = (hex || "#000000").replace("#", "");
  const full = clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean;
  const n = parseInt(full, 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return [r.toFixed(4), g.toFixed(4), b.toFixed(4)];
}

// Convert UTF-8 string to PDF WinAnsi/ASCII safe literal string
function escapePdfText(str) {
  const s = String(str ?? "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—/g, "--")
    .replace(/–/g, "-")
    .replace(/×/g, "x")
    .replace(/·/g, "-")
    .replace(/•/g, "*")
    .replace(/[^ -~]/g, "");
  return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

// Approximate Helvetica / Courier glyph width in ems for right/center text alignment
function approxTextWidth(text, fontSize, fontKey) {
  const s = String(text ?? "");
  if (fontKey === "F3") return s.length * fontSize * 0.6; // Courier monospace
  let units = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if ("ilI.,;:'!| ".includes(ch)) units += 0.28;
    else if ("fjrt()[]{}-/".includes(ch)) units += 0.36;
    else if ("mwMW@#%&".includes(ch)) units += 0.82;
    else if (ch >= "A" && ch <= "Z") units += 0.68;
    else if (ch >= "0" && ch <= "9") units += 0.56;
    else units += 0.52;
  }
  const boldFactor = fontKey === "F2" ? 1.04 : 1.0;
  return units * fontSize * boldFactor;
}

function mapFont(family, weight) {
  if (family === "mono") return "F3";
  if (weight === "bold" || Number(weight) >= 600) return "F2";
  return "F1";
}

function buildPageStream(page) {
  const H = page.heightPt;
  const cmds = [];
  const yPdf = (y) => (H - y).toFixed(3);

  for (const op of page.ops) {
    if (op.type === "rect") {
      const rx = op.x.toFixed(3);
      const ry = (H - op.y - op.h).toFixed(3);
      const rw = op.w.toFixed(3);
      const rh = op.h.toFixed(3);
      if (op.fill && op.fill !== "none") {
        const [r, g, b] = hexToRgb01(op.fill);
        cmds.push(`${r} ${g} ${b} rg ${rx} ${ry} ${rw} ${rh} re f`);
      }
      if (op.stroke && op.stroke !== "none") {
        const [r, g, b] = hexToRgb01(op.stroke);
        const sw = (op.strokeWidth || 0.5).toFixed(3);
        cmds.push(`${sw} w ${r} ${g} ${b} RG ${rx} ${ry} ${rw} ${rh} re S`);
      }
    } else if (op.type === "line") {
      const [r, g, b] = hexToRgb01(op.stroke || "#000000");
      const sw = (op.strokeWidth || 0.5).toFixed(3);
      cmds.push(`${sw} w ${r} ${g} ${b} RG ${op.x1.toFixed(3)} ${yPdf(op.y1)} m ${op.x2.toFixed(3)} ${yPdf(op.y2)} l S`);
    } else if (op.type === "circle") {
      // 4-segment cubic bezier circle approximation (k = 0.55228475)
      const cx = op.cx;
      const cy = H - op.cy;
      const rad = op.r;
      const k = rad * 0.55228475;
      const path = [
        `${(cx + rad).toFixed(3)} ${cy.toFixed(3)} m`,
        `${(cx + rad).toFixed(3)} ${(cy + k).toFixed(3)} ${(cx + k).toFixed(3)} ${(cy + rad).toFixed(3)} ${cx.toFixed(3)} ${(cy + rad).toFixed(3)} c`,
        `${(cx - k).toFixed(3)} ${(cy + rad).toFixed(3)} ${(cx - rad).toFixed(3)} ${(cy + k).toFixed(3)} ${(cx - rad).toFixed(3)} ${cy.toFixed(3)} c`,
        `${(cx - rad).toFixed(3)} ${(cy - k).toFixed(3)} ${(cx - k).toFixed(3)} ${(cy - rad).toFixed(3)} ${cx.toFixed(3)} ${(cy - rad).toFixed(3)} c`,
        `${(cx + k).toFixed(3)} ${(cy - rad).toFixed(3)} ${(cx + rad).toFixed(3)} ${(cy - k).toFixed(3)} ${(cx + rad).toFixed(3)} ${cy.toFixed(3)} c`,
      ].join(" ");
      if (op.fill && op.fill !== "none") {
        const [r, g, b] = hexToRgb01(op.fill);
        cmds.push(`${r} ${g} ${b} rg ${path} f`);
      }
      if (op.stroke && op.stroke !== "none") {
        const [r, g, b] = hexToRgb01(op.stroke);
        const sw = (op.strokeWidth || 0.5).toFixed(3);
        cmds.push(`${sw} w ${r} ${g} ${b} RG ${path} S`);
      }
    } else if (op.type === "text") {
      const txt = escapePdfText(op.text);
      if (!txt) continue;
      const fKey = mapFont(op.family, op.weight);
      const size = op.size || 10;
      const [r, g, b] = hexToRgb01(op.fill || "#000000");
      let tx = op.x;
      const w = approxTextWidth(op.text, size, fKey);
      if (op.anchor === "middle") tx -= w / 2;
      else if (op.anchor === "end") tx -= w;
      // Baseline adjustment: SVG y is baseline when baseline="alphabetic", or center when baseline="middle"
      const baselineY = op.baseline === "middle" ? op.y + size * 0.34 : op.y;
      const ls = op.letterSpacing ? `${op.letterSpacing.toFixed(3)} Tc ` : "0 Tc ";
      cmds.push(`BT ${r} ${g} ${b} rg /${fKey} ${size.toFixed(3)} Tf ${ls}${tx.toFixed(3)} ${yPdf(baselineY)} Td (${txt}) Tj ET`);
    }
  }
  return cmds.join("\n");
}

export function buildPdfBytes(pages) {
  // Objects:
  // 1: Catalog
  // 2: Pages
  // 3: Font F1 (Helvetica)
  // 4: Font F2 (Helvetica-Bold)
  // 5: Font F3 (Courier)
  // Then for each page i: (6 + i*2) = Page, (7 + i*2) = Content stream
  const objects = [];
  const pageIds = [];

  for (let i = 0; i < pages.length; i++) {
    pageIds.push(6 + i * 2);
  }

  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`);
  objects.push("3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n");
  objects.push("4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n");
  objects.push("5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n");

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const pageObjId = 6 + i * 2;
    const contentObjId = 7 + i * 2;
    const stream = buildPageStream(p);
    const streamBytes = new TextEncoder().encode(stream).length;
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.widthPt.toFixed(2)} ${p.heightPt.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamBytes} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = [0];
  let pos = 0;

  const pushStr = (s) => {
    const b = encoder.encode(s);
    chunks.push(b);
    pos += b.length;
  };

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");
  for (const obj of objects) {
    offsets.push(pos);
    pushStr(obj);
  }

  const xrefPos = pos;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    pushStr(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
  }
  pushStr(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const c of chunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  return out;
}
