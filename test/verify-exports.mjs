import assert from "node:assert/strict";
import fs from "node:fs";
import { DEFAULT_STATE, SAMPLE_MILESTONES } from "../js/config.js";
import { buildPosterScene, renderSceneToSvg, buildDeskPlannerPages } from "../js/poster-renderer.js";
import { buildPdfBytes } from "../js/pdf-writer.js";

for (const layout of ["editorial", "linear", "quarterly", "weeks52"]) {
  const st = { ...DEFAULT_STATE, layout, milestones: SAMPLE_MILESTONES, showWeekNumbers: true };
  const scene = buildPosterScene(st);
  const svg = renderSceneToSvg(scene, { interactive: false });
  assert.ok(svg.startsWith("<svg ") && svg.endsWith("</svg>"), `SVG valid for ${layout}`);
  assert.ok(svg.length > 5000, `SVG non-empty for ${layout}`);

  const pdf = buildPdfBytes([scene]);
  const head = new TextDecoder().decode(pdf.slice(0, 8));
  assert.equal(head, "%PDF-1.4", `PDF header valid for ${layout}`);
  assert.ok(pdf.length > 4000, `PDF non-empty for ${layout}`);
  fs.writeFileSync(`/tmp/yg-test-${layout}.pdf`, pdf);
}

const deskPages = buildDeskPlannerPages({ ...DEFAULT_STATE, milestones: SAMPLE_MILESTONES });
assert.equal(deskPages.length, 12);
const deskPdf = buildPdfBytes(deskPages);
fs.writeFileSync("/tmp/yg-test-desk-12m.pdf", deskPdf);
console.log("PASS: All 4 poster SVG/PDFs + 12-page Desk Planner PDF generated cleanly.");
