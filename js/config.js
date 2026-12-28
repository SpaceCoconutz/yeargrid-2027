export const STRIPE_PAYMENT_LINK = "https://buy.stripe.com/00w5kF7LhbNc3Y02tq9bO02";
export const UNLOCK_TOKEN = "yg2027pro";
export const STORAGE_KEY = "yeargrid_2027_state_v1";
export const PRO_STORAGE_KEY = "yeargrid_2027_pro_v1";

export const PALETTES = {
  cream: {
    id: "cream",
    name: "Archival Cream",
    paper: "#F6F2E9",
    ink: "#1A1816",
    muted: "#6E675F",
    rule: "#D8D1C5",
    ruleStrong: "#1A1816",
    weekendBg: "#ECE6D9",
    accent: "#C84B31",
    accentText: "#FFFFFF",
    dark: false,
  },
  mono: {
    id: "mono",
    name: "Swiss Mono",
    paper: "#FFFFFF",
    ink: "#111111",
    muted: "#666666",
    rule: "#D9D9D9",
    ruleStrong: "#111111",
    weekendBg: "#F3F3F3",
    accent: "#E1251B",
    accentText: "#FFFFFF",
    dark: false,
  },
  forest: {
    id: "forest",
    name: "Forest Linen",
    paper: "#EEF1EB",
    ink: "#1B3022",
    muted: "#596E60",
    rule: "#CFD6C9",
    ruleStrong: "#1B3022",
    weekendBg: "#E2E7DD",
    accent: "#B87D3B",
    accentText: "#FFFFFF",
    dark: false,
  },
  midnight: {
    id: "midnight",
    name: "Midnight Studio",
    paper: "#141518",
    ink: "#F2EFE9",
    muted: "#8E9099",
    rule: "#2B2D35",
    ruleStrong: "#F2EFE9",
    weekendBg: "#1D1F25",
    accent: "#E09F3E",
    accentText: "#141518",
    dark: true,
  },
  blueprint: {
    id: "blueprint",
    name: "Blueprint",
    paper: "#13294B",
    ink: "#F8FAFC",
    muted: "#9BB4D4",
    rule: "#274775",
    ruleStrong: "#F8FAFC",
    weekendBg: "#1A355E",
    accent: "#7DD3FC",
    accentText: "#13294B",
    dark: true,
  },
};

export const BW_FREE_PALETTE = {
  id: "bw-free",
  name: "Letter B&W (Free)",
  paper: "#FFFFFF",
  ink: "#111111",
  muted: "#555555",
  rule: "#D4D4D4",
  ruleStrong: "#111111",
  weekendBg: "#F2F2F2",
  accent: "#111111",
  accentText: "#FFFFFF",
  dark: false,
};

export const MILESTONE_COLORS = [
  { id: "vermilion", name: "Vermilion", hex: "#C84B31", text: "#FFFFFF" },
  { id: "cobalt", name: "Cobalt", hex: "#1D4ED8", text: "#FFFFFF" },
  { id: "pine", name: "Pine", hex: "#1F6F50", text: "#FFFFFF" },
  { id: "ochre", name: "Ochre", hex: "#C68B2C", text: "#FFFFFF" },
  { id: "ink", name: "Graphite", hex: "#2A2A2A", text: "#FFFFFF" },
];

// Physical print sizes in portrait points (1 inch = 72 pt)
export const PRINT_SIZES = [
  { id: "24x36", name: '24 × 36"', desc: "Wall Poster", widthPt: 1728, heightPt: 2592, widthIn: 24, heightIn: 36, pro: true },
  { id: "18x24", name: '18 × 24"', desc: "Medium Poster", widthPt: 1296, heightPt: 1728, widthIn: 18, heightIn: 24, pro: true },
  { id: "A1", name: "A1", desc: "594 × 841 mm", widthPt: 1683.78, heightPt: 2383.94, widthIn: 23.39, heightIn: 33.11, pro: true },
  { id: "A2", name: "A2", desc: "420 × 594 mm", widthPt: 1190.55, heightPt: 1683.78, widthIn: 16.54, heightIn: 23.39, pro: true },
  { id: "A3", name: "A3", desc: "297 × 420 mm", widthPt: 841.89, heightPt: 1190.55, widthIn: 11.69, heightIn: 16.54, pro: true },
  { id: "11x17", name: '11 × 17"', desc: "Tabloid", widthPt: 792, heightPt: 1224, widthIn: 11, heightIn: 17, pro: true },
  { id: "letter", name: '8.5 × 11"', desc: "US Letter", widthPt: 612, heightPt: 792, widthIn: 8.5, heightIn: 11, pro: false },
];

export const LAYOUTS = [
  { id: "editorial", name: "12-Month Editorial", sub: "3×4 Swiss grid", orientation: "portrait" },
  { id: "linear", name: "365-Day Linear Wall", sub: "Aligned weekend columns", orientation: "landscape" },
  { id: "quarterly", name: "Quarterly Sprints", sub: "Q1–Q4 focus blocks", orientation: "portrait" },
  { id: "weeks52", name: "52-Week Habit Grid", sub: "52×7 year-in-weeks", orientation: "portrait" },
];

export const DEFAULT_STATE = {
  layout: "editorial",
  palette: "cream",
  size: "24x36",
  title: "2027",
  subtitle: "MAKE IT COUNT",
  weekStart: "mon",
  showHolidays: true,
  showWeekNumbers: false,
  showWeekendTint: true,
  quarterFocus: {
    Q1: "Ship core product & establish daily rhythm",
    Q2: "Double down on growth & physical training",
    Q3: "Deep work sprint & summer travel",
    Q4: "Finish strong, review & plan 2028",
  },
  milestones: {},
};

export const SAMPLE_MILESTONES = {
  "2027-01-15": { label: "Q1 Kickoff", color: "#C84B31" },
  "2027-03-20": { label: "Product Launch", color: "#1D4ED8" },
  "2027-05-09": { label: "Half Marathon", color: "#1F6F50" },
  "2027-07-18": { label: "Japan Trip", color: "#C68B2C" },
  "2027-10-10": { label: "Annual Review", color: "#2A2A2A" },
  "2027-12-01": { label: "Ship v2.0", color: "#C84B31" },
};
