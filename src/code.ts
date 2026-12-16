// A pairing code is 8 characters shown as ABCD-EFGH. The alphabet has no 0, O, 1 or I, so nothing can be misread.
const ALLOWED = /^[A-HJ-NP-Z2-9]$/;
const CODE_LENGTH = 8;
const GROUP = 4;
const COMPLETE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

/** Whatever was typed or pasted, shown the way the code looks in Shopify admin: upper case, the dash added for you. */
export const formatCode = (input: string): string => {
  const chars = Array.from(input.toUpperCase()).filter((c) => ALLOWED.test(c)).slice(0, CODE_LENGTH).join("");
  return chars.length > GROUP ? `${chars.slice(0, GROUP)}-${chars.slice(GROUP)}` : chars;
};

export const isCompleteCode = (code: string): boolean => COMPLETE.test(code);
