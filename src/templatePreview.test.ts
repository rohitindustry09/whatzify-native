import assert from "node:assert/strict";
import { test } from "node:test";
import { CART_SAMPLE, SAMPLE_VARS, previewText, storeNameOf } from "./templatePreview";

// Every placeholder the server's order messages, cart reminders and product-details message can use.
const ORDER_VARS = ["name", "order", "items", "item_list", "total", "payment", "store", "tracking", "status_link", "ship_name", "address", "phone"];
const CART_VARS = ["name", "customer_name", "items", "item_list", "product_name", "product_image", "total", "store", "cart_link", "checkout_link"];
const WELCOME_VARS = ["store", "name", "ai"];
const DETAILS_VARS = ["product", "ask", "top", "bottom", "details", "link", "price", "stock", "weight", "height", "width", "depth", "size", "material"];

test("placeholders are filled with sample details", () => {
  assert.equal(previewText("Hi {{name}}, your order {{order}} is {{total}}.", "Brasstown"), "Hi Asha, your order #1001 is ₹1,419.");
});

test("the store placeholder is the store's own name", () => {
  assert.equal(previewText("Welcome to {{store}}", "The Brasstown"), "Welcome to The Brasstown");
});

test("a placeholder is matched whatever its capitals or spaces", () => {
  assert.equal(previewText("{{ NAME }} / {{Name}}", "S"), "Asha / Asha");
});

test("a placeholder nobody knows is removed, so raw braces never show", () => {
  assert.equal(previewText("Hi {{name}}{{nonsense}}!", "S"), "Hi Asha!");
  assert.equal(previewText("{{constructor}} {{__proto__}} {{toString}}", "S"), "");
});

test("three or more blank lines collapse to one, and the ends are trimmed", () => {
  assert.equal(previewText("\n\n  A\n\n\n\nB  \n\n", "S"), "A\n\nB");
});

test("an empty template previews as nothing", () => {
  assert.equal(previewText("", "S"), "");
  assert.equal(previewText("   \n ", "S"), "");
});

test("every placeholder the server offers has a sample, so no preview has a hole in it", () => {
  for (const key of [...new Set([...ORDER_VARS, ...CART_VARS, ...DETAILS_VARS, ...WELCOME_VARS])]) {
    if (key === "store") continue; // filled from the shop's own name when the preview is made
    if (key === "top" || key === "bottom") continue; // these two are optional lines that are empty on purpose
    assert.ok(Object.hasOwn(SAMPLE_VARS, key) && SAMPLE_VARS[key]!.length > 0, key);
  }
});

test("a cart reminder and the built-in product message preview with no leftover braces", () => {
  const cart = previewText("Hi {{name}}, you left {{items}} ({{total}}) in your cart at {{store}}.\n{{item_list}}\n{{cart_link}}", "Brasstown");
  assert.ok(!cart.includes("{{") && cart.includes("Brasstown") && cart.includes("•"));
  const details = previewText("Here are the details for *{{product}}*\n\n*Product Details*\n\n{{details}}\n\n*Product Link:* {{link}}\n\n{{ask}}", "Brasstown");
  assert.ok(!details.includes("{{") && details.includes("Product Link:"));
});

test("the store's name is read from its Shopify address", () => {
  assert.equal(storeNameOf("brasstown.myshopify.com"), "brasstown");
  assert.equal(storeNameOf("my-shop.myshopify.com"), "my-shop");
  assert.equal(storeNameOf("example.com"), "example.com");
  assert.equal(storeNameOf(""), "your store");
});

test("the cart reminder's sample items each carry their own product link, like the real message", () => {
  assert.equal(CART_SAMPLE.item_list, "• Product name × 2\n  https://your-store.com/products/product-name\n• Another product × 1\n  https://your-store.com/products/another-product");
  assert.equal(previewText("{{item_list}}", "S", CART_SAMPLE), CART_SAMPLE.item_list);
});

test("a message's own sample details win over the shared ones, and the store name still wins over both", () => {
  assert.equal(previewText("{{item_list}} / {{name}}", "S", { item_list: "ONE" }), "ONE / Asha");
  assert.equal(previewText("{{store}}", "Real", { store: "Fake" }), "Real");
});

test("without cart details, an order message's items have no links", () => {
  assert.doesNotMatch(previewText("{{item_list}}", "S"), /https?:/);
  assert.match(previewText("{{item_list}}", "S"), /^• Product name × 2\n• Another product × 1$/);
  assert.equal(previewText("{{items}}", "S"), "Product name × 2, Another product");
});

test("the samples fit any store: no product of one particular shop", () => {
  assert.doesNotMatch(JSON.stringify([SAMPLE_VARS, CART_SAMPLE]), /brass|diya|idol|deity/i);
});
