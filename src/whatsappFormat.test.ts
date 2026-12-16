import assert from "node:assert/strict";
import { test } from "node:test";
import { parseWhatsapp, stripWhatsapp, type Span } from "./whatsappFormat";

const plain = (text: string): Span => ({ text });

test("text with no marks stays as it is", () => {
  assert.deepEqual(parseWhatsapp("Hello there"), [plain("Hello there")]);
  assert.deepEqual(parseWhatsapp(""), []);
});

test("*bold*, _italic_, ~strike~ and `code` each style their words", () => {
  assert.deepEqual(parseWhatsapp("a *b* c"), [plain("a "), { text: "b", bold: true }, plain(" c")]);
  assert.deepEqual(parseWhatsapp("_slanted_"), [{ text: "slanted", italic: true }]);
  assert.deepEqual(parseWhatsapp("~gone~ now"), [{ text: "gone", strike: true }, plain(" now")]);
  assert.deepEqual(parseWhatsapp("use `code` here"), [plain("use "), { text: "code", code: true }, plain(" here")]);
});

test("the product line the assistant writes comes out bold with its colon inside", () => {
  assert.deepEqual(parseWhatsapp("• *Price:* ₹3,479"), [plain("• "), { text: "Price:", bold: true }, plain(" ₹3,479")]);
  assert.deepEqual(parseWhatsapp("*Product Details*"), [{ text: "Product Details", bold: true }]);
});

test("marks can sit inside each other", () => {
  assert.deepEqual(parseWhatsapp("*bold _and italic_*"), [{ text: "bold ", bold: true }, { text: "and italic", bold: true, italic: true }]);
});

test("a mark inside a word is not a mark, so snake_case and 5*3 are left alone", () => {
  assert.deepEqual(parseWhatsapp("my_product_name"), [plain("my_product_name")]);
  assert.deepEqual(parseWhatsapp("2*3*4"), [plain("2*3*4")]);
});

test("a lone star, a star followed by a space and an unclosed mark are shown as typed", () => {
  assert.deepEqual(parseWhatsapp("* item"), [plain("* item")]);
  assert.deepEqual(parseWhatsapp("*not closed"), [plain("*not closed")]);
  assert.deepEqual(parseWhatsapp("5 * 3 * 2"), [plain("5 * 3 * 2")]);
  assert.deepEqual(parseWhatsapp("** **"), [plain("** **")]);
});

test("a mark does not reach across a new line", () => {
  assert.deepEqual(parseWhatsapp("*one\ntwo*"), [plain("*one\ntwo*")]);
  assert.deepEqual(parseWhatsapp("*one*\n*two*"), [{ text: "one", bold: true }, plain("\n"), { text: "two", bold: true }]);
});

test("a three-backtick block is shown as code, new lines and all", () => {
  assert.deepEqual(parseWhatsapp("see\n```a\nb```\nend"), [plain("see\n"), { text: "a\nb", code: true }, plain("\nend")]);
});

test("a link keeps its underscores and tildes", () => {
  assert.deepEqual(parseWhatsapp("https://shop.test/a_b_c/~me"), [plain("https://shop.test/a_b_c/~me")]);
});

test("stripWhatsapp gives the plain words, for places that cannot show styles", () => {
  assert.equal(stripWhatsapp("Here are the details for *Brass Throne*\n• *Price:* ₹3,479"), "Here are the details for Brass Throne\n• Price: ₹3,479");
  assert.equal(stripWhatsapp("no marks"), "no marks");
});

test("a long message full of marks that never close is read in a blink, not frozen on", () => {
  const started = Date.now();
  const message = "*a ".repeat(6000); // 18,000 characters: just under the size where parsing is skipped altogether
  const spans = parseWhatsapp(message);
  assert.ok(Date.now() - started < 500, "took " + (Date.now() - started) + " ms");
  assert.deepEqual(spans, [{ text: message }]); // nothing lost, nothing styled
});

test("a huge message is shown as plain text instead of being parsed", () => {
  const huge = "*bold* ".repeat(5000);
  assert.deepEqual(parseWhatsapp(huge), [{ text: huge }]);
});

test("a closed mark after many unclosed ones on the same line is still found", () => {
  const spans = parseWhatsapp("*a *a *a *a ~done~");
  assert.deepEqual(spans, [{ text: "*a *a *a *a " }, { text: "done", strike: true }]);
});

test("many links and marks in one long message are read quickly too", () => {
  const started = Date.now();
  const message = "see https://shop.test/a_b_c ~x~ _y_ *z* ".repeat(450); // about 18,000 characters
  const spans = parseWhatsapp(message);
  assert.ok(Date.now() - started < 500, "took " + (Date.now() - started) + " ms");
  assert.equal(spans.map((s) => s.text).join(""), message.replace(/[*_~](?=[xyz][*_~])|(?<=[xyz])[*_~]/g, ""));
});
