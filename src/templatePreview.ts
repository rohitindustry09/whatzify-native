/**
 * Sample details for the "how it looks in WhatsApp" preview under each message's wording. Every placeholder the server fills for order
 * messages, cart reminders, the welcome and the product-details message has a sample here, so a preview never has a hole in it. The
 * server sends samples made from the store's own products, which win over these; these fit any store and are never a real customer's details.
 */
export const SAMPLE_VARS: Record<string, string> = {
  name: "Asha",
  customer_name: "Asha",
  ai: "How can I help you today? 😊 (the AI writes a new line each time)",
  order: "#1001",
  items: "Product name × 2, Another product",
  item_list: "• Product name × 2\n• Another product × 1",
  total: "₹1,419",
  payment: "Cash on delivery",
  tracking: "Delhivery DL123456\nhttps://track.example/DL123456",
  status_link: "https://your-store.com/orders/abc",
  ship_name: "Asha Verma",
  address: "12 Temple Street, Mysuru, Karnataka, 570001, India",
  phone: "+91 98111 22334",
  cart_link: "https://your-store.com/cart/12345:2",
  checkout_link: "https://your-store.com/cart/12345:2",
  product_name: "Product name + 1 more",
  product_image: "🖼️ [the product's picture]",
  product: "Product name",
  ask: "Would you like me to create a secure checkout link for you? 🛒",
  top: "",
  bottom: "",
  details: "• *Price:* ₹1,419\n• *Stock:* In stock (1 available)\n• *Weight:* 500 g\n• *Height:* 20 cm\n• *Width:* 12 cm\n• *Depth:* 5 cm",
  link: "https://your-store.com/products/product-name",
  price: "₹1,419",
  stock: "In stock (1 available)",
  weight: "500 g",
  height: "20 cm",
  width: "12 cm",
  depth: "5 cm",
  size: "6-10 Inch",
  material: "Cotton",
};

/** A cart reminder lists each product with its own page link under it (the real message does this for every product on the store's site). */
export const CART_SAMPLE: Record<string, string> = {
  item_list: "• Product name × 2\n  https://your-store.com/products/product-name\n• Another product × 1\n  https://your-store.com/products/another-product",
};

/** The wording with its {{placeholders}} filled by the samples (`extra` are details only this kind of message has) and the store's own name. Unknown placeholders vanish, like on the server. */
export function previewText(template: string, store: string, extra: Record<string, string> = {}): string {
  const values: Record<string, string> = { ...SAMPLE_VARS, ...extra, store };
  return template
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, key: string) => {
      const name = key.toLowerCase();
      return Object.hasOwn(values, name) ? values[name] ?? "" : "";
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** "brasstown.myshopify.com" -> "brasstown". */
export function storeNameOf(shop: string): string {
  return shop.replace(/\.myshopify\.com$/, "") || "your store";
}
