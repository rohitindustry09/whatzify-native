import assert from "node:assert/strict";
import { test } from "node:test";
import { checkReminders, delayLabel, hourText, minutesText, rowsFromMinutes } from "./cartTimes";

const LIMITS = { minMinutes: 15, maxMinutes: 10080, maxReminders: 3 };
const row = (value: string, unit: "minutes" | "hours" | "days" = "minutes") => ({ value, unit });

test("saved times are shown in the largest unit that holds them exactly", () => {
  assert.deepEqual(rowsFromMinutes([30, 1440, 90, 120, 10080]), [row("30"), row("1", "days"), row("90"), row("2", "hours"), row("7", "days")]);
});

test("a time is described in plain words", () => {
  assert.equal(delayLabel(30), "30 minutes");
  assert.equal(delayLabel(60), "1 hour");
  assert.equal(delayLabel(1440), "1 day");
  assert.equal(delayLabel(2880), "2 days");
});

test("minutes, hours and days become the comma-separated minutes the server expects, earliest first", () => {
  assert.deepEqual(checkReminders([row("1", "days"), row("30"), row("2", "hours")], LIMITS), { ok: true, delays: [30, 120, 1440], text: "30,120,1440" });
  assert.equal(minutesText([30, 120]), "30,120");
});

test("a reminder with no time, a fraction or a non-number is refused with a reason", () => {
  for (const value of ["", "  ", "abc", "1.5", "-5", "0"]) {
    const result = checkReminders([row(value)], LIMITS);
    assert.equal(result.ok, false, value);
    if (!result.ok) assert.match(result.message, /whole number/i);
  }
});

test("a time outside 15 minutes to 7 days is refused, at both ends and in any unit", () => {
  for (const r of [row("14"), row("10"), row("8", "days"), row("169", "hours"), row("20000")]) {
    const result = checkReminders([r], LIMITS);
    assert.equal(result.ok, false, JSON.stringify(r));
    if (!result.ok) assert.match(result.message, /15 minutes and 7 days/);
  }
  assert.equal(checkReminders([row("15")], LIMITS).ok, true);
  assert.equal(checkReminders([row("7", "days")], LIMITS).ok, true);
});

test("there must be one to three reminders, and no two at the same time", () => {
  assert.match(String((checkReminders([], LIMITS) as { message: string }).message), /at least one/i);
  assert.match(String((checkReminders([row("20"), row("30"), row("40"), row("50")], LIMITS) as { message: string }).message), /up to 3/i);
  const same = checkReminders([row("1", "hours"), row("60")], LIMITS);
  assert.equal(same.ok, false);
  if (!same.ok) assert.match(same.message, /same time/i);
});

test("the limits come from the server, so a different maximum is respected", () => {
  assert.equal(checkReminders([row("20"), row("30")], { ...LIMITS, maxReminders: 1 }).ok, false);
});

test("an hour field accepts 0 to 23 only, and says which hour in words", () => {
  assert.equal(hourText("9"), 9);
  assert.equal(hourText(" 23 "), 23);
  for (const bad of ["", "24", "-1", "9.5", "nine"]) assert.equal(hourText(bad), null, bad);
});
