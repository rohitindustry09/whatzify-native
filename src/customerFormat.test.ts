import assert from "node:assert/strict";
import { test } from "node:test";
import { budgetLabel, capital, fulfillmentTone, journeyLabel, needLabel, paymentTone, sinceLabel, stageLabel, stageTone, topicLabel } from "./customerFormat";

test("the buying stage is said in plain words, and an unknown one reads as browsing", () => {
  assert.equal(journeyLabel("ready_to_buy"), "Ready to buy");
  assert.equal(journeyLabel("comparing"), "Comparing options");
  assert.equal(journeyLabel("cancelled"), "Changed their mind");
  assert.equal(journeyLabel("something new"), "Just browsing");
});

test("what a customer needs and what they asked are named for a person to read", () => {
  assert.equal(needLabel("location"), "Place");
  assert.equal(needLabel("size"), "Size");
  assert.equal(needLabel("colour"), "Colour");
  assert.equal(topicLabel("details"), "Product details");
  assert.equal(topicLabel("returns"), "Returns");
  assert.equal(stageLabel("requested"), "Waiting for an answer");
  assert.equal(stageLabel("answered"), "Answered");
  assert.equal(stageTone("requested"), "warn");
  assert.equal(stageTone("answered"), "ok");
});

test("order statuses get a colour that says whether to worry", () => {
  assert.equal(fulfillmentTone("fulfilled", false), "ok");
  assert.equal(fulfillmentTone("unfulfilled", false), "warn");
  assert.equal(fulfillmentTone("fulfilled", true), "bad");
  assert.equal(fulfillmentTone("delivered", false), "ok");
  for (const s of ["returned", "coming back", "lost", "cancelled in note"]) assert.equal(fulfillmentTone(s, false), "bad", s);
  for (const s of ["in transit", "out for delivery", "shipped"]) assert.equal(fulfillmentTone(s, false), "info", s);
  for (const s of ["needs a look", "refund started", "delivery failed", "on hold", ""]) assert.equal(fulfillmentTone(s, false), "warn", s);
  assert.equal(paymentTone("paid"), "ok");
  assert.equal(paymentTone("pending"), "warn");
  assert.equal(paymentTone("refunded"), "bad");
  assert.equal(paymentTone(""), "plain");
});

test("a budget is written with thousands separators", () => {
  assert.equal(budgetLabel(3000), "Budget up to 3,000");
  assert.equal(budgetLabel(1250000), "Budget up to 1,250,000");
});

test("the first-seen date is written the same way everywhere, and a bad date says nothing", () => {
  assert.equal(sinceLabel("2026-11-02T08:30:00.000Z"), "Customer since 2 Nov 2026");
  assert.equal(sinceLabel(""), "");
  assert.equal(sinceLabel("not a date"), "");
});

test("capital only raises the first letter", () => {
  assert.equal(capital("partially fulfilled"), "Partially fulfilled");
  assert.equal(capital(""), "");
});
