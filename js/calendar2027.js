// 100% exact 2027 calendar math (common year, 365 days, Jan 1 = Friday, Dec 31 = Friday)
export const YEAR = 2027;

export const MONTHS = [
  { index: 0, name: "January", short: "JAN", days: 31 },
  { index: 1, name: "February", short: "FEB", days: 28 },
  { index: 2, name: "March", short: "MAR", days: 31 },
  { index: 3, name: "April", short: "APR", days: 30 },
  { index: 4, name: "May", short: "MAY", days: 31 },
  { index: 5, name: "June", short: "JUN", days: 30 },
  { index: 6, name: "July", short: "JUL", days: 31 },
  { index: 7, name: "August", short: "AUG", days: 31 },
  { index: 8, name: "September", short: "SEP", days: 30 },
  { index: 9, name: "October", short: "OCT", days: 31 },
  { index: 10, name: "November", short: "NOV", days: 30 },
  { index: 11, name: "December", short: "DEC", days: 31 },
];

export const US_HOLIDAYS_2027 = {
  "2027-01-01": "New Year's Day",
  "2027-01-18": "MLK Jr. Day",
  "2027-02-15": "Presidents' Day",
  "2027-05-31": "Memorial Day",
  "2027-06-19": "Juneteenth",
  "2027-07-04": "Independence Day",
  "2027-09-06": "Labor Day",
  "2027-10-11": "Columbus / Indigenous Peoples' Day",
  "2027-11-11": "Veterans Day",
  "2027-11-25": "Thanksgiving",
  "2027-12-25": "Christmas Day",
};

export const WEEKDAYS_SUN = ["S", "M", "T", "W", "T", "F", "S"];
export const WEEKDAYS_MON = ["M", "T", "W", "T", "F", "S", "S"];
export const WEEKDAYS_SUN_SHORT = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
export const WEEKDAYS_MON_SHORT = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export function formatIsoDate(monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${YEAR}-${m}-${d}`;
}

// UTC day-of-week: 0 = Sunday, 1 = Monday, ..., 6 = Saturday
export function getDayOfWeekSun0(monthIndex, day) {
  return new Date(Date.UTC(YEAR, monthIndex, day)).getUTCDay();
}

// Offset within a week starting on Sunday (0..6) or Monday (0..6)
export function getWeekColumn(monthIndex, day, weekStart = "mon") {
  const sun0 = getDayOfWeekSun0(monthIndex, day);
  return weekStart === "mon" ? (sun0 + 6) % 7 : sun0;
}

export function isWeekend(monthIndex, day) {
  const d = getDayOfWeekSun0(monthIndex, day);
  return d === 0 || d === 6;
}

// ISO 8601 week number (Monday-based, week 1 contains Jan 4)
export function getISOWeekNumber(monthIndex, day) {
  const dt = new Date(Date.UTC(YEAR, monthIndex, day));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
}

// Build 6x7 (or 5x7 / 6x7) grid of rows for a month
export function buildMonthGrid(monthIndex, weekStart = "mon") {
  const { days } = MONTHS[monthIndex];
  const startCol = getWeekColumn(monthIndex, 1, weekStart);
  const rows = [];
  let row = new Array(7).fill(null);
  let col = startCol;

  for (let d = 1; d <= days; d++) {
    row[col] = {
      day: d,
      monthIndex,
      iso: formatIsoDate(monthIndex, d),
      weekend: isWeekend(monthIndex, d),
      holiday: US_HOLIDAYS_2027[formatIsoDate(monthIndex, d)] || null,
      isoWeek: getISOWeekNumber(monthIndex, d),
    };
    col++;
    if (col === 7) {
      rows.push(row);
      row = new Array(7).fill(null);
      col = 0;
    }
  }
  if (col > 0) rows.push(row);
  return rows;
}

// Build all 365 days of 2027 in order
export function buildAllDays2027() {
  const out = [];
  let doy = 1;
  for (let m = 0; m < 12; m++) {
    for (let d = 1; d <= MONTHS[m].days; d++) {
      const iso = formatIsoDate(m, d);
      out.push({
        doy,
        monthIndex: m,
        day: d,
        iso,
        dowSun0: getDayOfWeekSun0(m, d),
        weekend: isWeekend(m, d),
        holiday: US_HOLIDAYS_2027[iso] || null,
        isoWeek: getISOWeekNumber(m, d),
      });
      doy++;
    }
  }
  return out;
}

export function formatReadableDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const wds = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return `${wds[dt.getUTCDay()]}, ${MONTHS[m - 1].name} ${d}, ${y}`;
}
