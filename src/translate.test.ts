import assert from "node:assert/strict";
import { test } from "node:test";
import { canTranslate, errorLine, languageName, looksNonEnglish, translatedLabel } from "./translate";

test("text in another script is not English", () => {
  for (const text of ["ತಿಮ್ಮಪ್ಪನ ವಿಗ್ರಹ ಎಷ್ಟು", "नमस्ते आप कैसे हैं", "வணக்கம்", "你好", "مرحبا", "Привет", "こんにちは", "안녕하세요", "สวัสดี"]) {
    assert.equal(looksNonEnglish(text), true, text);
  }
});

test("one foreign word among English still counts, so the customer can tap to be sure", () => {
  assert.equal(looksNonEnglish("Hello ನಮಸ್ಕಾರ, price?"), true);
});

test("accented Latin letters point to another language", () => {
  assert.equal(looksNonEnglish("Cuánto cuesta esta estatua"), true);
  assert.equal(looksNonEnglish("Où puis-je acheter ça"), true);
});

test("romanised Hindi and other Latin-script languages are caught by their lack of English words", () => {
  assert.equal(looksNonEnglish("mujhe yeh murti chahiye kitne ka hai"), true);
  assert.equal(looksNonEnglish("price kya hai bhai"), true);
});

test("ordinary English shop talk is left alone", () => {
  for (const text of [
    "How much is this idol?", "Is this the 6 inch one?", "Please send price for brass lakshmi ganesh set", "Brass Ganesha 6 inch available?",
    "Can I get the Ganesha idol in 6 inch?", "Yes, send the checkout link please", "Order ORD1042 has not arrived", "i dont know whats the delivery time",
  ]) assert.equal(looksNonEnglish(text), false, text);
});

test("too little to judge, or nothing to translate, is never flagged", () => {
  for (const text of ["", "   ", "ok", "Hello", "thanks 🙏", "👍", "12345", "COD available?", "https://www.thebrasstown.com/products/exquisite-brass-arch", "me@example.com", "₹1,419", "ORD1042"]) {
    assert.equal(looksNonEnglish(text), false, text);
  }
});

test("a web address or number inside foreign text does not hide it", () => {
  assert.equal(looksNonEnglish("ಇದು https://www.thebrasstown.com/products/x ಎಷ್ಟು"), true);
});

test("only the customer's own words get the translate button", () => {
  const kannada = "ನಮಸ್ಕಾರ";
  assert.equal(canTranslate({ role: "user" }, kannada), true);
  for (const role of ["assistant", "agent", "note", "system"]) assert.equal(canTranslate({ role }, kannada), false, role);
  assert.equal(canTranslate({ role: "user" }, "How much?"), false);
  assert.equal(canTranslate({ role: "user" }, "[Customer sent a voice message]"), false);
  assert.equal(canTranslate({ role: "user" }, ""), false);
});

test("a language code becomes its name, and an unknown one still reads sensibly", () => {
  assert.equal(languageName("kn"), "Kannada");
  assert.equal(languageName("hi"), "Hindi");
  assert.equal(languageName("zh-CN"), "Chinese");
  assert.equal(languageName("HI"), "Hindi");
  assert.equal(languageName("xx"), "");
  assert.equal(languageName(""), "");
});

test("the line above a translation says where it came from", () => {
  assert.equal(translatedLabel("kn"), "Translated from Kannada");
  assert.equal(translatedLabel("xx"), "Translated to English");
  assert.equal(translatedLabel(""), "Translated to English");
  assert.equal(translatedLabel("en"), "Already in English");
});

test("each way a translation can fail has its own plain sentence", () => {
  const reasons = ["network", "server", "rate_limited", "too_long", "unavailable"] as const;
  const lines = reasons.map((r) => errorLine(r));
  assert.equal(new Set(lines).size, reasons.length);
  assert.match(errorLine("network"), /connection/i);
  assert.match(errorLine("too_long"), /too long/i);
  for (const retryable of ["network", "server", "rate_limited", "unavailable"] as const) assert.match(errorLine(retryable), /try again/i, retryable);
  assert.doesNotMatch(errorLine("too_long"), /try again/i);
});
