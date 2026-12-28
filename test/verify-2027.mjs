import assert from "node:assert/strict";
import {
  MONTHS,
  getDayOfWeekSun0,
  getWeekColumn,
  buildMonthGrid,
  buildAllDays2027,
  getISOWeekNumber,
  US_HOLIDAYS_2027,
} from "../js/calendar2027.js";

// Expected 2027 start weekday (0=Sun..6=Sat) and day counts
const expected = [
  { name: "January", days: 31, startSun0: 5 },   // Fri
  { name: "February", days: 28, startSun0: 1 },  // Mon
  { name: "March", days: 31, startSun0: 1 },     // Mon
  { name: "April", days: 30, startSun0: 4 },     // Thu
  { name: "May", days: 31, startSun0: 6 },       // Sat
  { name: "June", days: 30, startSun0: 2 },      // Tue
  { name: "July", days: 31, startSun0: 4 },      // Thu
  { name: "August", days: 31, startSun0: 0 },    // Sun
  { name: "September", days: 30, startSun0: 3 }, // Wed
  { name: "October", days: 31, startSun0: 5 },   // Fri
  { name: "November", days: 30, startSun0: 1 },  // Mon
  { name: "December", days: 31, startSun0: 3 },  // Wed
];

assert.equal(MONTHS.length, 12);
let total = 0;
for (let m = 0; m < 12; m++) {
  const actualDays = new Date(Date.UTC(2027, m + 1, 0)).getUTCDate();
  assert.equal(MONTHS[m].days, expected[m].days, `${MONTHS[m].name} days`);
  assert.equal(MONTHS[m].days, actualDays, `${MONTHS[m].name} UTC days`);
  assert.equal(getDayOfWeekSun0(m, 1), expected[m].startSun0, `${MONTHS[m].name} start weekday`);

  // Verify Sunday-start & Monday-start grids contain exact days 1..N in correct columns
  for (const ws of ["sun", "mon"]) {
    const grid = buildMonthGrid(m, ws);
    const flat = grid.flat().filter(Boolean);
    assert.equal(flat.length, expected[m].days, `${MONTHS[m].name} ${ws} count`);
    assert.equal(flat[0].day, 1);
    assert.equal(flat[flat.length - 1].day, expected[m].days);
    const firstCol = grid[0].findIndex(Boolean);
    assert.equal(firstCol, getWeekColumn(m, 1, ws), `${MONTHS[m].name} ${ws} start col`);
  }
  total += MONTHS[m].days;
}

assert.equal(total, 365, "2027 must have 365 days");
const all = buildAllDays2027();
assert.equal(all.length, 365);
assert.equal(all[0].iso, "2027-01-01");
assert.equal(all[0].dowSun0, 5, "Jan 1, 2027 is Friday");
assert.equal(all[364].iso, "2027-12-31");
assert.equal(all[364].dowSun0, 5, "Dec 31, 2027 is Friday");

// ISO week sanity checks
assert.equal(getISOWeekNumber(0, 1), 53, "Jan 1 2027 is ISO week 53 of 2026");
assert.equal(getISOWeekNumber(0, 4), 1, "Jan 4 2027 is ISO week 1");
assert.equal(getISOWeekNumber(11, 31), 52, "Dec 31 2027 is ISO week 52");

// Check max linear columns needed for both sun & mon starts
for (const ws of ["sun", "mon"]) {
  const maxCols = Math.max(...MONTHS.map((_, m) => getWeekColumn(m, 1, ws) + MONTHS[m].days));
  assert.ok(maxCols <= 37, `${ws} maxCols ${maxCols} <= 37`);
}

// Verify US holiday weekdays
assert.equal(getDayOfWeekSun0(0, 18), 1, "MLK Day is Monday");
assert.equal(getDayOfWeekSun0(1, 15), 1, "Presidents Day is Monday");
assert.equal(getDayOfWeekSun0(4, 31), 1, "Memorial Day is Monday");
assert.equal(getDayOfWeekSun0(8, 6), 1, "Labor Day is Monday");
assert.equal(getDayOfWeekSun0(9, 11), 1, "Columbus Day is Monday");
assert.equal(getDayOfWeekSun0(10, 25), 4, "Thanksgiving is Thursday");
assert.equal(Object.keys(US_HOLIDAYS_2027).length, 11);

console.log("PASS: All 2027 calendar math checks passed (12 months, 365 days, Sun/Mon grids, ISO weeks, 11 US holidays).");
