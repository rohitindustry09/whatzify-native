import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_RESUME_MINUTES, MIN_RESUME_MINUTES, resumeFields, resumeHint, resumeMinutesFrom } from "./autoResume";

test("the waiting time must be a whole number of minutes in the allowed range", () => {
  assert.equal(resumeMinutesFrom("30"), 30);
  assert.equal(resumeMinutesFrom(" 45 "), 45);
  assert.equal(resumeMinutesFrom("5"), MIN_RESUME_MINUTES);
  assert.equal(resumeMinutesFrom("1440"), MAX_RESUME_MINUTES);
  for (const bad of ["", "abc", "4", "1441", "-30", "2.5", "1e3", "0", "30 minutes"]) assert.equal(resumeMinutesFrom(bad), null, bad);
});

test("the switch and the time are sent as the text the server expects", () => {
  assert.deepEqual(resumeFields(true, 45), { intent: "resume", autoResume: "true", autoResumeMinutes: "45" });
  assert.deepEqual(resumeFields(false, 30), { intent: "resume", autoResume: "false", autoResumeMinutes: "30" });
});

test("the hint says what the switch does right now", () => {
  assert.match(resumeHint(false, 30), /off/i);
  assert.match(resumeHint(false, 30), /stay with you/i);
  assert.match(resumeHint(true, 30), /need a human go back to the AI/i);
  assert.match(resumeHint(true, 45), /45 minutes/);
  assert.match(resumeHint(true, 1), /1 minute\b/, "a single minute is not plural");
});
