/** A run of text and how WhatsApp styles it. */
export type Span = { text: string; bold?: boolean; italic?: boolean; strike?: boolean; code?: boolean };
type Style = Omit<Span, "text">;

const MARKS: Record<string, keyof Style> = { "*": "bold", _: "italic", "~": "strike", "`": "code" };
const BLOCK = /```([\s\S]*?)```/g;
const WORD = /[\p{L}\p{N}]/u;
const SPACE = /\s/;
const URL_AT = /https?:\/\/\S+/y; // sticky: it only matches right where lastIndex points, so no copy of the rest of the text is made
const MAX_STYLED_CHARS = 20_000; // a message longer than this is shown as typed: nobody writes styled text that long, and a customer could send a pathological one

const isWord = (ch: string | undefined) => ch !== undefined && WORD.test(ch);

/** A mark opens at a word edge and is followed by a real character, so "5 * 3" and "my_product" are not styled. */
function opensAt(text: string, i: number): boolean {
  const next = text[i + 1];
  return !isWord(text[i - 1]) && next !== undefined && !SPACE.test(next) && next !== text[i];
}

/** Where the mark opened at `i` closes: on the same line, after a non-space, at a word edge. `stop` is where the search ended, so a later mark of the same kind before it need not search again. */
function closeFor(text: string, i: number): { close: number; stop: number } {
  const mark = text[i];
  let j = i + 2;
  for (; j < text.length; j++) {
    if (text[j] === "\n") return { close: -1, stop: j };
    if (text[j] === mark && !SPACE.test(text[j - 1]) && !isWord(text[j + 1])) return { close: j, stop: j };
  }
  return { close: -1, stop: j };
}

function push(out: Span[], text: string, style: Style): void {
  if (!text) return;
  const last = out[out.length - 1];
  const same = last && last.bold === style.bold && last.italic === style.italic && last.strike === style.strike && last.code === style.code;
  if (same) out[out.length - 1] = { ...last, text: last.text + text };
  else out.push({ text, ...style });
}

function inline(text: string, style: Style, out: Span[]): void {
  let plain = "";
  let i = 0;
  const noCloserBefore: Record<string, number> = {}; // per mark: a search that found nothing up to here means a later mark of that kind finds nothing either
  while (i < text.length) {
    URL_AT.lastIndex = i;
    const link = text.startsWith("http", i) ? URL_AT.exec(text) : null; // a web address is never styled: its underscores and tildes are part of it
    if (link) { plain += link[0]; i += link[0].length; continue; }
    const kind = MARKS[text[i]];
    let close = -1;
    if (kind && opensAt(text, i) && i >= (noCloserBefore[text[i]] ?? 0)) {
      const found = closeFor(text, i);
      close = found.close;
      if (close < 0) noCloserBefore[text[i]] = found.stop;
    }
    if (kind && close > 0) {
      push(out, plain, style);
      plain = "";
      const inner = text.slice(i + 1, close);
      if (kind === "code") push(out, inner, { ...style, code: true });
      else inline(inner, { ...style, [kind]: true }, out);
      i = close + 1;
      continue;
    }
    plain += text[i];
    i += 1;
  }
  push(out, plain, style);
}

/** Splits a WhatsApp message into styled runs: *bold*, _italic_, ~strike~, `code` and ```blocks```, the way WhatsApp itself reads them. */
export function parseWhatsapp(text: string): Span[] {
  if (text.length > MAX_STYLED_CHARS) return [{ text }];
  const out: Span[] = [];
  let from = 0;
  for (const block of text.matchAll(BLOCK)) {
    inline(text.slice(from, block.index), {}, out);
    push(out, block[1].replace(/^\n|\n$/g, ""), { code: true });
    from = (block.index ?? 0) + block[0].length;
  }
  inline(text.slice(from), {}, out);
  return out;
}

/** The same message with its marks taken out, for a one-line preview. */
export const stripWhatsapp = (text: string): string => parseWhatsapp(text).map((s) => s.text).join("");
