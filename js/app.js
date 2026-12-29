import {
  PALETTES,
  MILESTONE_COLORS,
  PRINT_SIZES,
  LAYOUTS,
  DEFAULT_STATE,
  SAMPLE_MILESTONES,
  STRIPE_PAYMENT_LINK,
  UNLOCK_TOKEN,
  STORAGE_KEY,
  PRO_STORAGE_KEY,
} from "./config.js?v=3";
import { formatReadableDate } from "./calendar2027.js?v=3";
import {
  buildPosterScene,
  renderSceneToSvg,
  buildDeskPlannerPages,
  getPageDimensions,
} from "./poster-renderer.js?v=3";
import { buildPdfBytes } from "./pdf-writer.js?v=3";

// ---- State & Persistence ----
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      quarterFocus: {
        ...DEFAULT_STATE.quarterFocus,
        ...(parsed.quarterFocus || {}),
      },
      milestones: parsed.milestones || {},
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

// The inline script in <head> removes the unlock value from the URL before Google
// Analytics loads and keeps it in memory for this function. The URL fallback keeps
// the unlock working if that inline script did not run.
function checkProUnlock() {
  let unlocked = false;
  try {
    unlocked = localStorage.getItem(PRO_STORAGE_KEY) === "1";
  } catch {
    unlocked = false;
  }

  const params = new URLSearchParams(window.location.search);
  const handed = window.__yeargridUnlock;
  delete window.__yeargridUnlock;
  let justUnlocked = false;
  if (handed === UNLOCK_TOKEN || params.get("unlocked") === UNLOCK_TOKEN) {
    unlocked = true;
    justUnlocked = true;
    try {
      localStorage.setItem(PRO_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  }
  if (params.has("unlocked")) {
    params.delete("unlocked");
    const qs = params.toString();
    const cleanUrl = window.location.pathname + (qs ? "?" + qs : "") + window.location.hash;
    window.history.replaceState({}, "", cleanUrl);
  }
  return { unlocked, justUnlocked };
}

function trackEvent(name, params) {
  try {
    if (typeof window.yeargridTrack === "function") window.yeargridTrack(name, params);
  } catch {
    // ignore analytics errors
  }
}

let state = loadState();
const unlockInfo = checkProUnlock();

// Deep link from the /yeargrid/ guide pages: ?layout=linear|weeks52|quarterly|editorial
// Switches only the layout. Saved milestones and every other setting are kept.
// Runs after checkProUnlock(), which removes only the "unlocked" param and keeps "layout".
function applyLayoutFromQuery() {
  const requested = new URLSearchParams(window.location.search).get("layout");
  if (!requested || !LAYOUTS.some((l) => l.id === requested)) return;
  if (state.layout === requested) return;
  state.layout = requested;
  saveState();
}
applyLayoutFromQuery();
let isPro = unlockInfo.unlocked;
let selectedDate = null;
let selectedMsColor = MILESTONE_COLORS[0].hex;

// ---- DOM refs ----
const posterFrame = document.getElementById("poster-frame");
const stageLayoutLabel = document.getElementById("stage-layout-label");
const stageSizeLabel = document.getElementById("stage-size-label");
const layoutGrid = document.getElementById("layout-grid");
const paletteGrid = document.getElementById("palette-grid");
const inputTitle = document.getElementById("input-title");
const inputSubtitle = document.getElementById("input-subtitle");
const wsMon = document.getElementById("ws-mon");
const wsSun = document.getElementById("ws-sun");
const optHolidays = document.getElementById("opt-holidays");
const optWeeks = document.getElementById("opt-weeks");
const optWeekend = document.getElementById("opt-weekend");
const quarterBox = document.getElementById("quarter-focus-box");
const selectSize = document.getElementById("select-size");
const tierPill = document.getElementById("tier-pill");
const topUpgradeBtn = document.getElementById("top-upgrade-btn");
const proPriceTag = document.getElementById("pro-price-tag");
const proLockedBox = document.getElementById("pro-locked-box");
const proUnlockedBox = document.getElementById("pro-unlocked-box");
const unlockBanner = document.getElementById("unlock-banner");
const msEditor = document.getElementById("ms-editor");
const msDateLabel = document.getElementById("ms-date-label");
const msLabelInput = document.getElementById("ms-label-input");
const msColorRow = document.getElementById("ms-color-row");
const msDeleteBtn = document.getElementById("ms-delete");
const msEmpty = document.getElementById("ms-empty");
const msList = document.getElementById("ms-list");
const btnClearMs = document.getElementById("btn-clear-ms");
const toastEl = document.getElementById("toast");

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

// ---- Mini schematic thumbs for the 4 layouts ----
const LAYOUT_THUMBS = {
  editorial: '<svg viewBox="0 0 44 24"><rect x="1" y="1" width="12" height="5" fill="currentColor" opacity=".8"/><rect x="16" y="1" width="12" height="5" fill="currentColor" opacity=".8"/><rect x="31" y="1" width="12" height="5" fill="currentColor" opacity=".8"/><rect x="1" y="9" width="12" height="5" fill="currentColor" opacity=".45"/><rect x="16" y="9" width="12" height="5" fill="currentColor" opacity=".45"/><rect x="31" y="9" width="12" height="5" fill="currentColor" opacity=".45"/><rect x="1" y="17" width="12" height="5" fill="currentColor" opacity=".25"/><rect x="16" y="17" width="12" height="5" fill="currentColor" opacity=".25"/><rect x="31" y="17" width="12" height="5" fill="currentColor" opacity=".25"/></svg>',
  linear: '<svg viewBox="0 0 44 24"><rect x="1" y="2" width="42" height="3" fill="currentColor" opacity=".85"/><rect x="1" y="7" width="42" height="3" fill="currentColor" opacity=".55"/><rect x="1" y="12" width="42" height="3" fill="currentColor" opacity=".85"/><rect x="1" y="17" width="42" height="3" fill="currentColor" opacity=".55"/></svg>',
  quarterly: '<svg viewBox="0 0 44 24"><rect x="1" y="1" width="9" height="4" fill="#C84B31"/><rect x="12" y="1" width="31" height="4" fill="currentColor" opacity=".35"/><rect x="1" y="7" width="9" height="4" fill="#C84B31"/><rect x="12" y="7" width="31" height="4" fill="currentColor" opacity=".35"/><rect x="1" y="13" width="9" height="4" fill="#C84B31"/><rect x="12" y="13" width="31" height="4" fill="currentColor" opacity=".35"/><rect x="1" y="19" width="9" height="4" fill="#C84B31"/><rect x="12" y="19" width="31" height="4" fill="currentColor" opacity=".35"/></svg>',
  weeks52: '<svg viewBox="0 0 44 24"><rect x="1" y="1" width="19" height="22" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="24" y="1" width="19" height="22" fill="none" stroke="currentColor" stroke-width="1.2"/><line x1="1" y1="6" x2="20" y2="6" stroke="currentColor" opacity=".5"/><line x1="1" y1="12" x2="20" y2="12" stroke="currentColor" opacity=".5"/><line x1="1" y1="18" x2="20" y2="18" stroke="currentColor" opacity=".5"/><line x1="24" y1="6" x2="43" y2="6" stroke="currentColor" opacity=".5"/><line x1="24" y1="12" x2="43" y2="12" stroke="currentColor" opacity=".5"/><line x1="24" y1="18" x2="43" y2="18" stroke="currentColor" opacity=".5"/></svg>',
};

// ---- Build Static Controls ----
function initControls() {
  // Layouts
  layoutGrid.innerHTML = "";
  for (const l of LAYOUTS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "layout-btn";
    btn.dataset.layout = l.id;
    btn.innerHTML = `
      <div class="layout-thumb">${LAYOUT_THUMBS[l.id]}</div>
      <span class="l-name">${l.name}</span>
      <span class="l-sub">${l.sub}</span>
    `;
    btn.addEventListener("click", () => {
      state.layout = l.id;
      saveState();
      renderAll();
    });
    layoutGrid.appendChild(btn);
  }

  // Palettes
  paletteGrid.innerHTML = "";
  for (const p of Object.values(PALETTES)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "palette-btn";
    btn.dataset.palette = p.id;
    btn.innerHTML = `
      <span class="palette-left">
        <span class="swatch" style="background:${p.paper}">
          <i style="background:${p.ink}"></i>
          <i style="background:${p.accent}"></i>
        </span>
        <span>${p.name}</span>
      </span>
      <span class="mono" style="font-size:10.5px;color:var(--muted)">${p.paper}</span>
    `;
    btn.addEventListener("click", () => {
      state.palette = p.id;
      saveState();
      renderAll();
    });
    paletteGrid.appendChild(btn);
  }

  // Sizes
  selectSize.innerHTML = "";
  for (const s of PRINT_SIZES) {
    const opt = document.createElement("option");
    opt.value = s.id;
    opt.textContent = `${s.name} — ${s.desc}${s.pro ? "" : " (Free B&W)"}`;
    selectSize.appendChild(opt);
  }

  // Milestone color dots
  msColorRow.innerHTML = "";
  for (const c of MILESTONE_COLORS) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "ms-color-dot";
    dot.style.background = c.hex;
    dot.title = c.name;
    dot.dataset.color = c.hex;
    dot.addEventListener("click", () => {
      selectedMsColor = c.hex;
      updateMsColorDots();
    });
    msColorRow.appendChild(dot);
  }

  // Stripe links
  topUpgradeBtn.href = STRIPE_PAYMENT_LINK;
  document.getElementById("pro-buy-btn").href = STRIPE_PAYMENT_LINK;
}

function updateMsColorDots() {
  for (const dot of msColorRow.querySelectorAll(".ms-color-dot")) {
    dot.classList.toggle("is-active", dot.dataset.color === selectedMsColor);
  }
}

// ---- Render Everything ----
function renderPoster() {
  const scene = buildPosterScene(state);
  const svgStr = renderSceneToSvg(scene, { interactive: true, selectedDate });
  posterFrame.innerHTML = svgStr;

  const layoutObj = LAYOUTS.find((l) => l.id === state.layout) || LAYOUTS[0];
  const dims = getPageDimensions(state.layout, state.size);
  stageLayoutLabel.textContent = layoutObj.name.toUpperCase();
  stageSizeLabel.textContent = `${dims.size.name} ${dims.orientation.toUpperCase()}`;
}

function renderMilestonesList() {
  const entries = Object.entries(state.milestones || {}).sort(([a], [b]) => a.localeCompare(b));
  msEmpty.hidden = entries.length > 0;
  btnClearMs.hidden = entries.length === 0;
  msList.innerHTML = "";

  for (const [iso, ms] of entries) {
    const li = document.createElement("li");
    li.className = "ms-item";
    li.innerHTML = `
      <div class="ms-item-left" title="Click to edit">
        <span class="ms-dot" style="background:${ms.color || "#C84B31"}"></span>
        <span class="ms-item-date">${iso.slice(5)}</span>
        <span class="ms-item-label"></span>
      </div>
      <button class="icon-btn" type="button" aria-label="Remove milestone">&times;</button>
    `;
    li.querySelector(".ms-item-label").textContent = ms.label;
    li.querySelector(".ms-item-left").addEventListener("click", () => openMilestoneEditor(iso));
    li.querySelector(".icon-btn").addEventListener("click", () => {
      delete state.milestones[iso];
      if (selectedDate === iso) closeMilestoneEditor();
      saveState();
      renderAll();
    });
    msList.appendChild(li);
  }
}

function syncProUI() {
  tierPill.textContent = isPro ? "Print Studio Pro" : "Free Studio";
  tierPill.classList.toggle("is-pro", isPro);
  topUpgradeBtn.hidden = isPro;
  proPriceTag.textContent = isPro ? "UNLOCKED" : "$5 ONCE";
  proLockedBox.hidden = isPro;
  proUnlockedBox.hidden = !isPro;
}

function renderAll() {
  for (const btn of layoutGrid.querySelectorAll(".layout-btn")) {
    btn.classList.toggle("is-active", btn.dataset.layout === state.layout);
  }
  for (const btn of paletteGrid.querySelectorAll(".palette-btn")) {
    btn.classList.toggle("is-active", btn.dataset.palette === state.palette);
  }
  inputTitle.value = state.title;
  inputSubtitle.value = state.subtitle;
  wsMon.classList.toggle("is-active", state.weekStart === "mon");
  wsSun.classList.toggle("is-active", state.weekStart === "sun");
  optHolidays.checked = Boolean(state.showHolidays);
  optWeeks.checked = Boolean(state.showWeekNumbers);
  optWeekend.checked = Boolean(state.showWeekendTint);
  quarterBox.hidden = state.layout !== "quarterly";
  for (const q of ["Q1", "Q2", "Q3", "Q4"]) {
    const el = document.getElementById("q-" + q);
    if (el) el.value = state.quarterFocus[q] || "";
  }
  selectSize.value = state.size;
  syncProUI();
  renderMilestonesList();
  renderPoster();
}

// ---- Milestone Editor ----
function openMilestoneEditor(iso) {
  selectedDate = iso;
  const existing = state.milestones[iso];
  msDateLabel.textContent = formatReadableDate(iso);
  msLabelInput.value = existing ? existing.label : "";
  selectedMsColor = existing ? existing.color : MILESTONE_COLORS[0].hex;
  msDeleteBtn.hidden = !existing;
  updateMsColorDots();
  msEditor.hidden = false;
  renderPoster();
  msLabelInput.focus();
}

function closeMilestoneEditor() {
  selectedDate = null;
  msEditor.hidden = true;
  renderPoster();
}

// ---- File Download Helpers ----
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function exportFreeLetterBwSvg() {
  const scene = buildPosterScene(state, { forceSizeId: "letter", forceBW: true });
  const svgStr = renderSceneToSvg(scene, { interactive: false });
  triggerDownload(
    new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" }),
    `yeargrid-2027-${state.layout}-letter-bw.svg`
  );
  showToast("Downloaded US Letter B&W SVG");
  trackEvent("free_download", { file_type: "svg", layout: state.layout, source: "studio" });
}

function exportProSvg() {
  if (!isPro) return;
  const scene = buildPosterScene(state);
  const svgStr = renderSceneToSvg(scene, { interactive: false });
  triggerDownload(
    new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" }),
    `yeargrid-2027-${state.layout}-${state.size}-${state.palette}.svg`
  );
  showToast(`Downloaded Vector SVG (${state.size})`);
}

function exportProPdf() {
  if (!isPro) return;
  const scene = buildPosterScene(state);
  const bytes = buildPdfBytes([scene]);
  triggerDownload(
    new Blob([bytes], { type: "application/pdf" }),
    `yeargrid-2027-${state.layout}-${state.size}-${state.palette}.pdf`
  );
  showToast(`Downloaded Print-Ready Vector PDF (${state.size})`);
}

function exportProDeskPlannerPdf() {
  if (!isPro) return;
  const pages = buildDeskPlannerPages(state);
  const bytes = buildPdfBytes(pages);
  triggerDownload(
    new Blob([bytes], { type: "application/pdf" }),
    `yeargrid-2027-desk-planner-12months-${state.palette}.pdf`
  );
  showToast("Downloaded 12-Month Desk Planner PDF");
}

function exportProPng() {
  if (!isPro) return;
  const scene = buildPosterScene(state);
  const svgStr = renderSceneToSvg(scene, { interactive: false });
  const maxLongEdge = 3600;
  const aspect = scene.widthPt / scene.heightPt;
  let pxW, pxH;
  if (aspect >= 1) {
    pxW = maxLongEdge;
    pxH = Math.round(maxLongEdge / aspect);
  } else {
    pxH = maxLongEdge;
    pxW = Math.round(maxLongEdge * aspect);
  }

  const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, pxW, pxH);
    URL.revokeObjectURL(url);
    canvas.toBlob((pngBlob) => {
      if (!pngBlob) {
        showToast("PNG export failed in this browser");
        return;
      }
      triggerDownload(
        pngBlob,
        `yeargrid-2027-${state.layout}-${state.size}-${state.palette}-3600px.png`
      );
      showToast(`Downloaded High-Res PNG (${pxW}×${pxH}px)`);
    }, "image/png");
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    showToast("PNG render error — use Vector PDF or SVG");
  };
  img.src = url;
}

// ---- Wire Events ----
function bindEvents() {
  posterFrame.addEventListener("click", (e) => {
    const hit = e.target.closest("[data-date]");
    if (!hit) return;
    openMilestoneEditor(hit.getAttribute("data-date"));
  });

  inputTitle.addEventListener("input", () => {
    state.title = inputTitle.value || "2027";
    saveState();
    renderPoster();
  });

  inputSubtitle.addEventListener("input", () => {
    state.subtitle = inputSubtitle.value;
    saveState();
    renderPoster();
  });

  wsMon.addEventListener("click", () => {
    state.weekStart = "mon";
    saveState();
    renderAll();
  });
  wsSun.addEventListener("click", () => {
    state.weekStart = "sun";
    saveState();
    renderAll();
  });

  optHolidays.addEventListener("change", () => {
    state.showHolidays = optHolidays.checked;
    saveState();
    renderPoster();
  });
  optWeeks.addEventListener("change", () => {
    state.showWeekNumbers = optWeeks.checked;
    saveState();
    renderPoster();
  });
  optWeekend.addEventListener("change", () => {
    state.showWeekendTint = optWeekend.checked;
    saveState();
    renderPoster();
  });

  for (const q of ["Q1", "Q2", "Q3", "Q4"]) {
    const el = document.getElementById("q-" + q);
    el.addEventListener("input", () => {
      state.quarterFocus[q] = el.value;
      saveState();
      renderPoster();
    });
  }

  selectSize.addEventListener("change", () => {
    state.size = selectSize.value;
    saveState();
    renderPoster();
  });

  document.getElementById("ms-close").addEventListener("click", closeMilestoneEditor);
  document.getElementById("ms-save").addEventListener("click", () => {
    if (!selectedDate) return;
    const label = msLabelInput.value.trim();
    if (!label) {
      delete state.milestones[selectedDate];
    } else {
      state.milestones[selectedDate] = { label, color: selectedMsColor };
    }
    saveState();
    closeMilestoneEditor();
    renderAll();
  });
  msLabelInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      document.getElementById("ms-save").click();
    } else if (e.key === "Escape") {
      closeMilestoneEditor();
    }
  });
  msDeleteBtn.addEventListener("click", () => {
    if (!selectedDate) return;
    delete state.milestones[selectedDate];
    saveState();
    closeMilestoneEditor();
    renderAll();
  });

  document.getElementById("btn-sample-ms").addEventListener("click", () => {
    state.milestones = { ...state.milestones, ...structuredClone(SAMPLE_MILESTONES) };
    saveState();
    renderAll();
    showToast("Loaded 6 sample milestones");
  });

  btnClearMs.addEventListener("click", () => {
    state.milestones = {};
    closeMilestoneEditor();
    saveState();
    renderAll();
    showToast("Cleared milestones");
  });

  document.getElementById("btn-free-svg").addEventListener("click", exportFreeLetterBwSvg);
  document.getElementById("quick-free-svg").addEventListener("click", exportFreeLetterBwSvg);
  document.getElementById("btn-free-print").addEventListener("click", () => window.print());
  document.getElementById("quick-print").addEventListener("click", () => window.print());

  document.getElementById("btn-pro-pdf").addEventListener("click", exportProPdf);
  document.getElementById("btn-pro-svg").addEventListener("click", exportProSvg);
  document.getElementById("btn-pro-png").addEventListener("click", exportProPng);
  document.getElementById("btn-pro-desk").addEventListener("click", exportProDeskPlannerPdf);

  for (const id of ["top-upgrade-btn", "pro-buy-btn"]) {
    const link = document.getElementById(id);
    const sendCheckout = () => trackEvent("begin_checkout", {
      value: 5,
      currency: "USD",
      items: [{ item_id: "yeargrid-2027-print-studio", item_name: "Print Studio Pack", price: 5, quantity: 1 }],
    });
    link.addEventListener("click", sendCheckout);
    link.addEventListener("auxclick", (e) => {
      if (e.button === 1) sendCheckout();
    });
  }

  document.getElementById("dismiss-banner").addEventListener("click", () => {
    unlockBanner.hidden = true;
  });
}

initControls();
bindEvents();
renderAll();

if (unlockInfo.justUnlocked) {
  unlockBanner.hidden = false;
  showToast("Print Studio Pack unlocked");

  // Not a "purchase": the unlock link is static and does not verify a payment.
  if (typeof window.yeargridTrack === "function") {
    const key = "yeargrid_2027_pro_unlock_tracked_v1";
    let already = false;
    try {
      already = localStorage.getItem(key) === "1";
      localStorage.setItem(key, "1");
    } catch {
      // ignore
    }
    if (!already) trackEvent("pro_unlock", {});
  }
}
