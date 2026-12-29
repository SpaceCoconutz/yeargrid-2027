import {
  MONTHS,
  WEEKDAYS_MON,
  WEEKDAYS_SUN,
  WEEKDAYS_MON_SHORT,
  WEEKDAYS_SUN_SHORT,
  buildMonthGrid,
  buildAllDays2027,
  getWeekColumn,
  getISOWeekNumber,
  formatIsoDate,
  US_HOLIDAYS_2027,
} from "./calendar2027.js?v=3";
import { PALETTES, BW_FREE_PALETTE, PRINT_SIZES, LAYOUTS } from "./config.js?v=3";

function escXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function truncate(str, maxChars) {
  const s = String(str ?? "").trim();
  if (s.length <= maxChars) return s;
  return s.slice(0, Math.max(1, maxChars - 1)) + "...";
}

export function getPageDimensions(layoutId, sizeId) {
  const size = PRINT_SIZES.find((s) => s.id === sizeId) || PRINT_SIZES[0];
  const layout = LAYOUTS.find((l) => l.id === layoutId) || LAYOUTS[0];
  if (layout.orientation === "landscape") {
    return {
      widthPt: size.heightPt,
      heightPt: size.widthPt,
      widthIn: size.heightIn,
      heightIn: size.widthIn,
      orientation: "landscape",
      size,
    };
  }
  return {
    widthPt: size.widthPt,
    heightPt: size.heightPt,
    widthIn: size.widthIn,
    heightIn: size.heightIn,
    orientation: "portrait",
    size,
  };
}

// Compute a normalized drawing scene in exact page points
export function buildPosterScene(state, opts = {}) {
  const sizeId = opts.forceSizeId || state.size || "24x36";
  const pal = opts.forceBW
    ? BW_FREE_PALETTE
    : PALETTES[state.palette] || PALETTES.cream;

  const dims = getPageDimensions(state.layout, sizeId);
  const W = dims.widthPt;
  const H = dims.heightPt;
  const shortEdge = Math.min(W, H);
  const u = shortEdge / 1000;

  const ops = [];
  const hits = [];

  const rect = (x, y, w, h, fill, stroke = "none", strokeWidth = 0) =>
    ops.push({ type: "rect", x, y, w, h, fill, stroke, strokeWidth });
  const line = (x1, y1, x2, y2, stroke, strokeWidth = 0.75 * u) =>
    ops.push({ type: "line", x1, y1, x2, y2, stroke, strokeWidth });
  const circle = (cx, cy, r, fill, stroke = "none", strokeWidth = 0) =>
    ops.push({ type: "circle", cx, cy, r, fill, stroke, strokeWidth });
  const text = (x, y, str, size, fill, extra = {}) =>
    ops.push({
      type: "text",
      x,
      y,
      text: String(str ?? ""),
      size,
      fill,
      weight: extra.weight || "normal",
      family: extra.family || "sans",
      anchor: extra.anchor || "start",
      baseline: extra.baseline || "alphabetic",
      letterSpacing: extra.letterSpacing || 0,
    });

  // Full bleed paper background
  rect(0, 0, W, H, pal.paper);

  // Outer editorial margins
  const mx = W * 0.055;
  const mt = H * 0.048;
  const mb = H * 0.042;
  const cw = W - mx * 2;

  // Header block
  const isLandscape = dims.orientation === "landscape";
  const headerH = isLandscape ? H * 0.115 : H * 0.095;
  const titleText = (state.title || "2027").trim();
  const subText = (state.subtitle || "").trim().toUpperCase();
  const weekTag = state.weekStart === "mon" ? "MON - SUN" : "SUN - SAT";

  const titleSize = Math.min(headerH * 0.68, (cw * 0.55) / Math.max(4, titleText.length * 0.62));
  text(mx, mt + headerH * 0.66, titleText, titleSize, pal.ink, {
    weight: "bold",
    letterSpacing: -titleSize * 0.03,
  });

  if (subText) {
    text(W - mx, mt + headerH * 0.42, subText, 16 * u, pal.accent, {
      weight: "bold",
      anchor: "end",
      letterSpacing: 2.2 * u,
    });
  }
  const metaRight = [
    "365 DAYS",
    weekTag,
    state.showHolidays ? "US HOLIDAYS" : null,
  ]
    .filter(Boolean)
    .join("  /  ");
  text(W - mx, mt + headerH * 0.68, metaRight, 11 * u, pal.muted, {
    family: "mono",
    anchor: "end",
    letterSpacing: 0.8 * u,
  });

  const headerRuleY = mt + headerH * 0.88;
  line(mx, headerRuleY, W - mx, headerRuleY, pal.ruleStrong, 1.8 * u);

  // Milestones legend footer reservation
  const milestoneEntries = Object.entries(state.milestones || {}).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const footerH = milestoneEntries.length > 0 ? Math.max(44 * u, H * 0.055) : 26 * u;
  const gridTop = headerRuleY + 18 * u;
  const gridBottom = H - mb - footerH;
  const gridH = gridBottom - gridTop;

  const weekdays = state.weekStart === "mon" ? WEEKDAYS_MON : WEEKDAYS_SUN;
  const milestones = state.milestones || {};

  function drawMonthBlock(monthIndex, bx, by, bw, bh, compact = false) {
    const mInfo = MONTHS[monthIndex];
    const mHeadH = Math.min(bh * 0.17, (compact ? 24 : 30) * u);
    const numStr = String(monthIndex + 1).padStart(2, "0");

    const mFontSize = Math.min(mHeadH * 0.66, (compact ? 14 : 17) * u);
    text(bx, by + mHeadH * 0.72, numStr, mFontSize * 0.82, pal.accent, {
      family: "mono",
      weight: "bold",
    });
    text(bx + mFontSize * 1.45, by + mHeadH * 0.72, mInfo.name.toUpperCase(), mFontSize, pal.ink, {
      weight: "bold",
      letterSpacing: 1.1 * u,
    });
    line(bx, by + mHeadH, bx + bw, by + mHeadH, pal.ruleStrong, 1.0 * u);

    const wkColW = state.showWeekNumbers ? bw * 0.115 : 0;
    const calX = bx + wkColW;
    const calW = bw - wkColW;
    const colW = calW / 7;

    const wdTop = by + mHeadH + 3 * u;
    const wdH = Math.min(bh * 0.11, (compact ? 15 : 18) * u);

    const rowsTop = wdTop + wdH + 2 * u;
    const rowsH = by + bh - rowsTop;
    const rowH = rowsH / 6;

    if (state.showWeekendTint) {
      for (let c = 0; c < 7; c++) {
        const isWkndCol =
          state.weekStart === "mon" ? c === 5 || c === 6 : c === 0 || c === 6;
        if (isWkndCol) {
          rect(calX + c * colW, wdTop, colW, wdH + 2 * u + rowH * 6, pal.weekendBg);
        }
      }
    }

    const wdFontSize = Math.min(wdH * 0.65, (compact ? 8.5 : 10) * u);
    if (state.showWeekNumbers) {
      text(bx + wkColW * 0.45, wdTop + wdH * 0.68, "W", wdFontSize * 0.88, pal.muted, {
        family: "mono",
        anchor: "middle",
      });
    }
    for (let c = 0; c < 7; c++) {
      const isWkndCol =
        state.weekStart === "mon" ? c === 5 || c === 6 : c === 0 || c === 6;
      text(
        calX + c * colW + colW * 0.5,
        wdTop + wdH * 0.68,
        weekdays[c],
        wdFontSize,
        isWkndCol ? pal.accent : pal.muted,
        { weight: "bold", anchor: "middle" }
      );
    }
    line(bx, wdTop + wdH, bx + bw, wdTop + wdH, pal.rule, 0.5 * u);

    const grid = buildMonthGrid(monthIndex, state.weekStart);
    const dayFontSize = Math.min(rowH * 0.46, colW * 0.42, (compact ? 11.5 : 14) * u);

    for (let r = 0; r < grid.length; r++) {
      const ry = rowsTop + r * rowH;
      if (r > 0) {
        line(calX, ry, bx + bw, ry, pal.rule, 0.35 * u);
      }

      if (state.showWeekNumbers) {
        const firstDayCell = grid[r].find(Boolean);
        if (firstDayCell) {
          text(
            bx + wkColW * 0.45,
            ry + rowH * 0.56,
            String(firstDayCell.isoWeek).padStart(2, "0"),
            dayFontSize * 0.72,
            pal.muted,
            { family: "mono", anchor: "middle", baseline: "middle" }
          );
        }
      }

      for (let c = 0; c < 7; c++) {
        const cell = grid[r][c];
        if (!cell) continue;
        const cx = calX + c * colW;
        const ms = milestones[cell.iso];
        const isHol = state.showHolidays && cell.holiday;

        hits.push({ iso: cell.iso, x: cx, y: ry, w: colW, h: rowH });

        if (ms) {
          const pad = Math.min(colW, rowH) * 0.1;
          const badgeColor = opts.forceBW ? pal.ink : ms.color || pal.accent;
          rect(cx + pad, ry + pad, colW - pad * 2, rowH - pad * 2, badgeColor);
          text(
            cx + colW * 0.5,
            ry + rowH * 0.52,
            String(cell.day),
            dayFontSize,
            "#FFFFFF",
            { weight: "bold", anchor: "middle", baseline: "middle" }
          );
        } else {
          text(
            cx + colW * 0.5,
            ry + rowH * 0.5,
            String(cell.day),
            dayFontSize,
            cell.weekend ? pal.muted : pal.ink,
            { weight: isHol ? "bold" : "normal", anchor: "middle", baseline: "middle" }
          );
          if (isHol) {
            circle(
              cx + colW * 0.5,
              ry + rowH * 0.82,
              Math.max(1.4 * u, dayFontSize * 0.14),
              pal.accent
            );
          }
        }
      }
    }
  }

  // ---- LAYOUT 1: 12-Month Editorial (3x4 Swiss grid) ----
  if (state.layout === "editorial") {
    const cols = 3;
    const rows = 4;
    const gapX = cw * 0.042;
    const gapY = gridH * 0.032;
    const cellW = (cw - gapX * (cols - 1)) / cols;
    const cellH = (gridH - gapY * (rows - 1)) / rows;

    for (let m = 0; m < 12; m++) {
      const col = m % cols;
      const row = Math.floor(m / cols);
      const bx = mx + col * (cellW + gapX);
      const by = gridTop + row * (cellH + gapY);
      drawMonthBlock(m, bx, by, cellW, cellH, false);
    }
  }

  // ---- LAYOUT 2: 365-Day Linear Wall (12 rows x 37 aligned columns) ----
  else if (state.layout === "linear") {
    const totalCols = 37;
    const labelW = cw * 0.072;
    const daysW = cw - labelW;
    const colW = daysW / totalCols;
    const headerStripH = Math.min(26 * u, gridH * 0.045);
    const bodyTop = gridTop + headerStripH;
    const rowH = (gridH - headerStripH) / 12;

    if (state.showWeekendTint) {
      for (let c = 0; c < totalCols; c++) {
        const dowIdx = c % 7;
        const isWknd =
          state.weekStart === "mon"
            ? dowIdx === 5 || dowIdx === 6
            : dowIdx === 0 || dowIdx === 6;
        if (isWknd) {
          rect(mx + labelW + c * colW, gridTop, colW, gridH, pal.weekendBg);
        }
      }
    }

    const wdFontSize = Math.min(colW * 0.36, 9.5 * u);
    for (let c = 0; c < totalCols; c++) {
      const dowIdx = c % 7;
      const isWknd =
        state.weekStart === "mon"
          ? dowIdx === 5 || dowIdx === 6
          : dowIdx === 0 || dowIdx === 6;
      text(
        mx + labelW + c * colW + colW * 0.5,
        gridTop + headerStripH * 0.68,
        weekdays[dowIdx],
        wdFontSize,
        isWknd ? pal.accent : pal.muted,
        { weight: "bold", anchor: "middle" }
      );
    }
    line(mx, bodyTop, W - mx, bodyTop, pal.ruleStrong, 1.1 * u);

    for (let m = 0; m < 12; m++) {
      const ry = bodyTop + m * rowH;
      const mInfo = MONTHS[m];
      const offset = getWeekColumn(m, 1, state.weekStart);

      text(mx, ry + rowH * 0.42, String(m + 1).padStart(2, "0"), 10 * u, pal.accent, {
        family: "mono",
        weight: "bold",
      });
      text(mx + 18 * u, ry + rowH * 0.42, mInfo.short, 13 * u, pal.ink, {
        weight: "bold",
        letterSpacing: 1.0 * u,
      });
      text(mx, ry + rowH * 0.72, `${mInfo.days}d`, 8.5 * u, pal.muted, {
        family: "mono",
      });

      line(mx, ry + rowH, W - mx, ry + rowH, pal.ruleStrong, m === 11 ? 1.1 * u : 0.6 * u);

      for (let d = 1; d <= mInfo.days; d++) {
        const c = offset + (d - 1);
        const cx = mx + labelW + c * colW;
        const iso = formatIsoDate(m, d);
        const ms = milestones[iso];
        const isHol = state.showHolidays && US_HOLIDAYS_2027[iso];

        rect(cx, ry, colW, rowH, "none", pal.rule, 0.35 * u);
        hits.push({ iso, x: cx, y: ry, w: colW, h: rowH });

        if (ms) {
          const badgeColor = opts.forceBW ? pal.ink : ms.color || pal.accent;
          rect(cx + 0.8 * u, ry + 0.8 * u, colW - 1.6 * u, rowH - 1.6 * u, badgeColor);
          text(cx + 3.5 * u, ry + 11.5 * u, String(d), 9.5 * u, "#FFFFFF", {
            weight: "bold",
          });
          text(
            cx + 3.5 * u,
            ry + rowH - 5 * u,
            truncate(ms.label, 6),
            Math.min(7.2 * u, colW * 0.24),
            "#FFFFFF",
            { weight: "bold" }
          );
        } else {
          text(cx + 3.5 * u, ry + 11.5 * u, String(d), 9.5 * u, pal.ink, {
            weight: isHol ? "bold" : "normal",
          });
          if (isHol) {
            circle(cx + colW - 5 * u, ry + 8 * u, 2.1 * u, pal.accent);
          }
          if (state.showWeekNumbers && (d === 1 || c % 7 === 0)) {
            text(
              cx + colW - 3 * u,
              ry + rowH - 4 * u,
              "W" + String(getISOWeekNumber(m, d)).padStart(2, "0"),
              6.5 * u,
              pal.muted,
              { family: "mono", anchor: "end" }
            );
          }
        }
      }
    }
  }

  // ---- LAYOUT 3: Quarterly Sprints (4 bold Q1-Q4 horizontal bands with editable focus lines) ----
  else if (state.layout === "quarterly") {
    const qKeys = ["Q1", "Q2", "Q3", "Q4"];
    const qRanges = ["JAN - MAR", "APR - JUN", "JUL - SEP", "OCT - DEC"];
    const bandGap = gridH * 0.028;
    const bandH = (gridH - bandGap * 3) / 4;

    for (let q = 0; q < 4; q++) {
      const by = gridTop + q * (bandH + bandGap);
      const qKey = qKeys[q];
      const focusText = (state.quarterFocus && state.quarterFocus[qKey]) || "";

      const leftW = cw * 0.22;
      const rightX = mx + leftW + cw * 0.03;
      const rightW = cw - leftW - cw * 0.03;

      if (q > 0) {
        line(mx, by - bandGap * 0.5, W - mx, by - bandGap * 0.5, pal.rule, 0.7 * u);
      }

      text(mx, by + 40 * u, qKey, 46 * u, pal.accent, {
        weight: "bold",
        letterSpacing: -1.5 * u,
      });
      text(mx, by + 60 * u, qRanges[q], 11 * u, pal.muted, {
        family: "mono",
        weight: "bold",
        letterSpacing: 1.4 * u,
      });
      line(mx, by + 72 * u, mx + leftW * 0.85, by + 72 * u, pal.ruleStrong, 1.0 * u);
      text(mx, by + 90 * u, "FOCUS", 8.5 * u, pal.muted, {
        family: "mono",
        letterSpacing: 1.5 * u,
      });

      const words = (focusText || "Define quarterly priority").split(/\s+/);
      const lines = [];
      let cur = "";
      for (const w of words) {
        if ((cur + " " + w).trim().length > 22) {
          if (cur) lines.push(cur);
          cur = w;
        } else {
          cur = (cur + " " + w).trim();
        }
      }
      if (cur) lines.push(cur);
      lines.slice(0, 4).forEach((ln, idx) => {
        text(mx, by + 108 * u + idx * 16 * u, ln, 11.5 * u, focusText ? pal.ink : pal.muted, {
          weight: focusText ? "bold" : "normal",
        });
      });

      const mGap = rightW * 0.035;
      const mW = (rightW - mGap * 2) / 3;
      for (let i = 0; i < 3; i++) {
        drawMonthBlock(q * 3 + i, rightX + i * (mW + mGap), by, mW, bandH, true);
      }
    }
  }

  // ---- LAYOUT 4: 52-Week Life & Habit Grid (Two halves: H1 & H2) ----
  else if (state.layout === "weeks52") {
    const allDays = buildAllDays2027();
    const weeks = [];
    let currentWeek = new Array(7).fill(null);

    for (const d of allDays) {
      const col = getWeekColumn(d.monthIndex, d.day, state.weekStart);
      if (col === 0 && currentWeek.some(Boolean)) {
        weeks.push(currentWeek);
        currentWeek = new Array(7).fill(null);
      }
      currentWeek[col] = d;
    }
    if (currentWeek.some(Boolean)) weeks.push(currentWeek);

    const splitIdx = Math.ceil(weeks.length / 2);
    const halves = [
      { title: "FIRST HALF  /  JAN - JUN", list: weeks.slice(0, splitIdx), startIdx: 0 },
      { title: "SECOND HALF  /  JUL - DEC", list: weeks.slice(splitIdx), startIdx: splitIdx },
    ];

    const colGap = cw * 0.05;
    const halfW = (cw - colGap) / 2;
    const subHeadH = 34 * u;
    const rowsPerHalf = Math.max(halves[0].list.length, halves[1].list.length);
    const rowH = (gridH - subHeadH) / rowsPerHalf;

    const wdShort = state.weekStart === "mon" ? WEEKDAYS_MON_SHORT : WEEKDAYS_SUN_SHORT;

    halves.forEach((half, hIdx) => {
      const hx = mx + hIdx * (halfW + colGap);
      text(hx, gridTop + 13 * u, half.title, 10.5 * u, pal.accent, {
        family: "mono",
        weight: "bold",
        letterSpacing: 1.2 * u,
      });

      const wkLabelW = halfW * 0.14;
      const dayAreaX = hx + wkLabelW;
      const dayW = (halfW - wkLabelW) / 7;

      if (state.showWeekendTint) {
        for (let c = 0; c < 7; c++) {
          const isWknd =
            state.weekStart === "mon" ? c === 5 || c === 6 : c === 0 || c === 6;
          if (isWknd) {
            rect(dayAreaX + c * dayW, gridTop + 20 * u, dayW, gridH - 20 * u, pal.weekendBg);
          }
        }
      }

      text(hx, gridTop + subHeadH - 5 * u, "WK", 8 * u, pal.muted, { family: "mono" });
      for (let c = 0; c < 7; c++) {
        const isWknd =
          state.weekStart === "mon" ? c === 5 || c === 6 : c === 0 || c === 6;
        text(
          dayAreaX + c * dayW + dayW * 0.5,
          gridTop + subHeadH - 5 * u,
          wdShort[c],
          8 * u,
          isWknd ? pal.accent : pal.muted,
          { family: "mono", weight: "bold", anchor: "middle" }
        );
      }
      line(hx, gridTop + subHeadH, hx + halfW, gridTop + subHeadH, pal.ruleStrong, 1.0 * u);

      half.list.forEach((wk, r) => {
        const ry = gridTop + subHeadH + r * rowH;
        const firstReal = wk.find(Boolean);
        const weekNum = half.startIdx + r + 1;
        const startsNewMonth = wk.find((d) => d && d.day === 1);

        if (startsNewMonth) {
          text(hx, ry + rowH * 0.54, MONTHS[startsNewMonth.monthIndex].short, 9.5 * u, pal.accent, {
            family: "mono",
            weight: "bold",
            baseline: "middle",
          });
        } else {
          const wkStr =
            state.showWeekNumbers && firstReal
              ? "W" + String(firstReal.isoWeek).padStart(2, "0")
              : String(weekNum).padStart(2, "0");
          text(hx, ry + rowH * 0.54, wkStr, 8.5 * u, pal.muted, {
            family: "mono",
            baseline: "middle",
          });
        }

        line(hx, ry + rowH, hx + halfW, ry + rowH, pal.rule, 0.4 * u);

        for (let c = 0; c < 7; c++) {
          const d = wk[c];
          if (!d) continue;
          const cx = dayAreaX + c * dayW;
          const ms = milestones[d.iso];
          const isHol = state.showHolidays && d.holiday;

          rect(cx, ry, dayW, rowH, "none", pal.rule, 0.3 * u);
          hits.push({ iso: d.iso, x: cx, y: ry, w: dayW, h: rowH });

          if (ms) {
            const badgeColor = opts.forceBW ? pal.ink : ms.color || pal.accent;
            rect(cx + 1.2 * u, ry + 1.2 * u, dayW - 2.4 * u, rowH - 2.4 * u, badgeColor);
            text(cx + dayW * 0.5, ry + rowH * 0.52, String(d.day), 9.5 * u, "#FFFFFF", {
              weight: "bold",
              anchor: "middle",
              baseline: "middle",
            });
          } else {
            const dayLabel = d.day === 1 ? `${MONTHS[d.monthIndex].short} 1` : String(d.day);
            text(
              cx + dayW * 0.5,
              ry + rowH * 0.52,
              dayLabel,
              d.day === 1 ? 8 * u : 9.5 * u,
              d.day === 1 ? pal.accent : d.weekend ? pal.muted : pal.ink,
              { weight: d.day === 1 || isHol ? "bold" : "normal", anchor: "middle", baseline: "middle" }
            );
            if (isHol) {
              circle(cx + dayW - 4.5 * u, ry + 5 * u, 1.8 * u, pal.accent);
            }
          }
        }
      });
    });
  }

  // ---- Footer: Milestones Legend or Swiss Colophon ----
  const footTop = gridBottom + 10 * u;
  line(mx, footTop, W - mx, footTop, pal.rule, 0.75 * u);

  if (milestoneEntries.length > 0) {
    text(mx, footTop + 15 * u, "MILESTONES", 8.5 * u, pal.muted, {
      family: "mono",
      weight: "bold",
      letterSpacing: 1.4 * u,
    });
    const maxItems = isLandscape ? 6 : 4;
    const shown = milestoneEntries.slice(0, maxItems * 2);
    const colW = cw / Math.min(maxItems, Math.max(1, shown.length));
    shown.forEach(([iso, ms], idx) => {
      const col = idx % maxItems;
      const row = Math.floor(idx / maxItems);
      const ix = mx + col * colW;
      const iy = footTop + 30 * u + row * 14 * u;
      const [, mm, dd] = iso.split("-");
      const dateShort = `${MONTHS[Number(mm) - 1].short} ${Number(dd)}`;
      const dotColor = opts.forceBW ? pal.ink : ms.color || pal.accent;
      circle(ix + 4 * u, iy - 3 * u, 3.2 * u, dotColor);
      text(ix + 11 * u, iy, `${dateShort}  ${truncate(ms.label, 22)}`, 9.2 * u, pal.ink, {
        weight: "bold",
      });
    });
  } else {
    text(mx, footTop + 16 * u, "YEARGRID 2027  /  SWISS EDITORIAL CALENDAR", 8.5 * u, pal.muted, {
      family: "mono",
      letterSpacing: 1.2 * u,
    });
    text(W - mx, footTop + 16 * u, `${dims.size.name}  (${dims.orientation.toUpperCase()})`, 8.5 * u, pal.muted, {
      family: "mono",
      anchor: "end",
      letterSpacing: 1.0 * u,
    });
  }

  return { widthPt: W, heightPt: H, widthIn: dims.widthIn, heightIn: dims.heightIn, ops, hits };
}

export function renderSceneToSvg(scene, { interactive = false, selectedDate = null } = {}) {
  const { widthPt: W, heightPt: H, widthIn, heightIn, ops, hits } = scene;
  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}" width="${widthIn}in" height="${heightIn}in" role="img" aria-label="YearGrid 2027 Calendar Poster">`
  );
  if (interactive) {
    parts.push(`<style>
      .yg-hit { fill: transparent; cursor: pointer; transition: fill 120ms ease; }
      .yg-hit:hover { fill: rgba(200, 75, 49, 0.14); }
      .yg-hit.is-selected { fill: rgba(200, 75, 49, 0.18); stroke: #C84B31; stroke-width: 1.8; }
    </style>`);
  }

  for (const op of ops) {
    if (op.type === "rect") {
      const strokeAttr =
        op.stroke && op.stroke !== "none"
          ? ` stroke="${op.stroke}" stroke-width="${(op.strokeWidth || 0.5).toFixed(2)}"`
          : "";
      parts.push(
        `<rect x="${op.x.toFixed(2)}" y="${op.y.toFixed(2)}" width="${op.w.toFixed(2)}" height="${op.h.toFixed(2)}" fill="${op.fill || "none"}"${strokeAttr}/>`
      );
    } else if (op.type === "line") {
      parts.push(
        `<line x1="${op.x1.toFixed(2)}" y1="${op.y1.toFixed(2)}" x2="${op.x2.toFixed(2)}" y2="${op.y2.toFixed(2)}" stroke="${op.stroke}" stroke-width="${(op.strokeWidth || 0.5).toFixed(2)}"/>`
      );
    } else if (op.type === "circle") {
      parts.push(
        `<circle cx="${op.cx.toFixed(2)}" cy="${op.cy.toFixed(2)}" r="${op.r.toFixed(2)}" fill="${op.fill}"/>`
      );
    } else if (op.type === "text") {
      const ff =
        op.family === "mono"
          ? "'IBM Plex Mono', 'Courier New', monospace"
          : "'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif";
      const fw = op.weight === "bold" ? "700" : "400";
      const ta = op.anchor || "start";
      const db = op.baseline === "middle" ? ' dominant-baseline="central"' : "";
      const ls = op.letterSpacing ? ` letter-spacing="${op.letterSpacing.toFixed(2)}"` : "";
      parts.push(
        `<text x="${op.x.toFixed(2)}" y="${op.y.toFixed(2)}" font-family="${ff}" font-size="${op.size.toFixed(2)}" font-weight="${fw}" fill="${op.fill}" text-anchor="${ta}"${db}${ls}>${escXml(op.text)}</text>`
      );
    }
  }

  if (interactive) {
    parts.push('<g class="yg-hit-layer">');
    for (const h of hits) {
      const cls = selectedDate === h.iso ? "yg-hit is-selected" : "yg-hit";
      parts.push(
        `<rect class="${cls}" data-date="${h.iso}" x="${h.x.toFixed(2)}" y="${h.y.toFixed(2)}" width="${h.w.toFixed(2)}" height="${h.h.toFixed(2)}"><title>${h.iso} — click to pin milestone</title></rect>`
      );
    }
    parts.push("</g>");
  }

  parts.push("</svg>");
  return parts.join("");
}

export function buildDeskPlannerPages(state) {
  const pal = PALETTES[state.palette] || PALETTES.cream;
  const W = 792;
  const H = 612;
  const mx = 36;
  const mt = 32;
  const mb = 28;
  const weekdays = state.weekStart === "mon" ? WEEKDAYS_MON_SHORT : WEEKDAYS_SUN_SHORT;
  const milestones = state.milestones || {};
  const pages = [];

  for (let m = 0; m < 12; m++) {
    const ops = [];
    const rect = (x, y, w, h, fill, stroke = "none", strokeWidth = 0) =>
      ops.push({ type: "rect", x, y, w, h, fill, stroke, strokeWidth });
    const line = (x1, y1, x2, y2, stroke, strokeWidth = 0.6) =>
      ops.push({ type: "line", x1, y1, x2, y2, stroke, strokeWidth });
    const text = (x, y, str, size, fill, extra = {}) =>
      ops.push({
        type: "text",
        x,
        y,
        text: String(str ?? ""),
        size,
        fill,
        weight: extra.weight || "normal",
        family: extra.family || "sans",
        anchor: extra.anchor || "start",
        baseline: extra.baseline || "alphabetic",
        letterSpacing: extra.letterSpacing || 0,
      });

    rect(0, 0, W, H, pal.paper);

    const mInfo = MONTHS[m];
    const numStr = String(m + 1).padStart(2, "0");

    text(mx, mt + 26, numStr, 26, pal.accent, { family: "mono", weight: "bold" });
    text(mx + 42, mt + 26, `${mInfo.name.toUpperCase()} 2027`, 26, pal.ink, {
      weight: "bold",
      letterSpacing: 0.6,
    });
    const sub = (state.subtitle || "DESK PLANNER").toUpperCase();
    text(W - mx, mt + 22, sub, 9.5, pal.muted, {
      family: "mono",
      anchor: "end",
      letterSpacing: 1.4,
    });
    line(mx, mt + 38, W - mx, mt + 38, pal.ruleStrong, 1.4);

    const contentTop = mt + 50;
    const contentH = H - contentTop - mb;
    const notesW = 165;
    const gap = 18;
    const calW = W - mx * 2 - notesW - gap;
    const grid = buildMonthGrid(m, state.weekStart);
    const numRows = grid.length;
    const wdH = 20;
    const colW = calW / 7;
    const rowH = (contentH - wdH) / numRows;

    if (state.showWeekendTint) {
      for (let c = 0; c < 7; c++) {
        const isWknd = state.weekStart === "mon" ? c === 5 || c === 6 : c === 0 || c === 6;
        if (isWknd) {
          rect(mx + c * colW, contentTop, colW, contentH, pal.weekendBg);
        }
      }
    }

    for (let c = 0; c < 7; c++) {
      const isWknd = state.weekStart === "mon" ? c === 5 || c === 6 : c === 0 || c === 6;
      text(mx + c * colW + 6, contentTop + 13, weekdays[c], 8.5, isWknd ? pal.accent : pal.muted, {
        family: "mono",
        weight: "bold",
      });
    }
    line(mx, contentTop + wdH, mx + calW, contentTop + wdH, pal.ruleStrong, 0.9);

    for (let r = 0; r < numRows; r++) {
      const ry = contentTop + wdH + r * rowH;
      for (let c = 0; c < 7; c++) {
        const cx = mx + c * colW;
        rect(cx, ry, colW, rowH, "none", pal.rule, 0.5);
        const cell = grid[r][c];
        if (!cell) continue;

        const ms = milestones[cell.iso];
        const hol = state.showHolidays ? cell.holiday : null;

        text(cx + 6, ry + 15, String(cell.day), 11, cell.weekend ? pal.muted : pal.ink, {
          weight: "bold",
        });

        if (state.showWeekNumbers && c === 0) {
          text(cx + colW - 5, ry + 14, `W${String(cell.isoWeek).padStart(2, "0")}`, 7.2, pal.muted, {
            family: "mono",
            anchor: "end",
          });
        }

        if (ms) {
          rect(cx + 4, ry + 22, colW - 8, 15, ms.color || pal.accent);
          text(cx + 7, ry + 32, truncate(ms.label, 13), 7.8, "#FFFFFF", { weight: "bold" });
        }

        if (hol) {
          text(cx + 6, ry + rowH - 7, truncate(hol, 15), 7.2, pal.accent, { weight: "bold" });
        }
      }
    }

    const nx = mx + calW + gap;
    text(nx, contentTop + 13, "NOTES & PRIORITIES", 8.5, pal.accent, {
      family: "mono",
      weight: "bold",
      letterSpacing: 1.0,
    });
    line(nx, contentTop + wdH, nx + notesW, contentTop + wdH, pal.ruleStrong, 0.9);

    const noteLines = 18;
    const lineStep = (contentH - wdH) / noteLines;
    for (let i = 1; i <= noteLines; i++) {
      const ly = contentTop + wdH + i * lineStep;
      line(nx, ly, nx + notesW, ly, pal.rule, 0.5);
    }

    text(mx, H - 12, "YEARGRID 2027  /  12-MONTH DESK PLANNER", 7.5, pal.muted, {
      family: "mono",
      letterSpacing: 1.0,
    });
    text(W - mx, H - 12, `PAGE ${numStr} / 12`, 7.5, pal.muted, {
      family: "mono",
      anchor: "end",
    });

    pages.push({ widthPt: W, heightPt: H, ops });
  }

  return pages;
}
