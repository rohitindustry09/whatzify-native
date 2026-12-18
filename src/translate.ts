/**
 * Which customer messages get a "translate" button, and the words around a translation. Pure, so every case can be tested.
 *
 * The language is judged on the phone, before anything is sent anywhere: text in another script is not English, accented Latin text
 * points to another language, and Latin text with hardly any English words (romanised Hindi, say) is flagged too. A wrong guess costs
 * nothing: tapping the button on English text just says "Already in English".
 */

// Letter blocks other than Latin, as code-point ranges. Written out because \p{Script=…} is not available in every JavaScript engine.
const OTHER_SCRIPTS: Array<[number, number]> = [
  [0x0370, 0x052f], // Greek, Cyrillic
  [0x0590, 0x077f], // Hebrew, Arabic, Syriac
  [0x0900, 0x0dff], // Devanagari to Sinhala: Hindi, Bengali, Gujarati, Tamil, Telugu, Kannada, Malayalam and their neighbours
  [0x0e00, 0x0fff], // Thai, Lao, Tibetan
  [0x1000, 0x1fff], // Myanmar, Georgian, Hangul Jamo, Ethiopic and others
  [0x3040, 0x9fff], // Kana, CJK
  [0xac00, 0xd7af], // Hangul
  [0xfb50, 0xfdff], [0xfe70, 0xfeff], // Arabic presentation forms
];

const hasOtherScript = (text: string): boolean => {
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x0370) continue;
    if (OTHER_SCRIPTS.some(([from, to]) => code >= from && code <= to)) return true;
  }
  return false;
};

// Enough of the everyday English a shopper writes that a normal English sentence is recognised, store words included.
const ENGLISH = new Set((
  "a about after again all also am an and any are as at available be because been before but buy by can cant cash check checkout cod color colour could " +
  "deliver delivered delivery did do does dont for from get give go going good had has have he hello hey hi how i if in inch inches is it its just " +
  "know like link look make me more my need no not now of off ok okay on one only or order orders other our out pay payment pic pics picture " +
  "please plz pls price pricing product products received refund return send shipping show size so some stock sure thank thanks that the their them then " +
  "there these they this time to today tomorrow u up us want was we what when where which who why will with would yes you your brass idol idols statue " +
  "set pooja puja diya lamp whats wheres hows ill im ive id isnt arent wasnt didnt doesnt wont cant couldnt shouldnt wouldnt any many much " +
  "weight height width cm mm kg gram grams discount offer cost rate total quantity gift available stock instock same other new old big small"
).split(/\s+/));

const MIN_WORDS = 3; // fewer words than this is too little to judge by vocabulary
const ENGLISH_SHARE = 0.5;
const ACCENTED_LATIN = /[À-ɏ]/; // é, ñ, ü and the rest of Latin-1 Supplement and Latin Extended-A/B

const URL_OR_EMAIL = /\bhttps?:\/\/\S+|\bwww\.\S+|\S+@\S+\.\S+/gi;

/** True when the text is probably not English. Judged only from the text itself. */
export function looksNonEnglish(text: string): boolean {
  const stripped = text.replace(URL_OR_EMAIL, " ");
  if (hasOtherScript(stripped)) return true;
  if (ACCENTED_LATIN.test(stripped)) return true;
  const words = (stripped.toLowerCase().replace(/['’]/g, "").match(/[a-z]+/g) ?? []).filter((w) => w.length > 0);
  if (words.length < MIN_WORDS) return false;
  const english = words.filter((w) => ENGLISH.has(w)).length;
  return english / words.length < ENGLISH_SHARE;
}

const PLACEHOLDER_ONLY = /^\[[^\]]*\]$/; // "[Customer sent a voice message]" with no real file or words

/** Does this message get the translate button? Only what the customer wrote, and only when it is probably not English. */
export function canTranslate(message: { role: string }, text: string): boolean {
  const body = text.trim();
  if (message.role !== "user" || !body || PLACEHOLDER_ONLY.test(body)) return false;
  return looksNonEnglish(body);
}

const LANGUAGES: Record<string, string> = {
  hi: "Hindi", kn: "Kannada", ta: "Tamil", te: "Telugu", ml: "Malayalam", mr: "Marathi", gu: "Gujarati", bn: "Bengali", pa: "Punjabi", ur: "Urdu",
  or: "Odia", as: "Assamese", ne: "Nepali", si: "Sinhala", sa: "Sanskrit", es: "Spanish", fr: "French", de: "German", pt: "Portuguese", it: "Italian",
  ar: "Arabic", ru: "Russian", zh: "Chinese", ja: "Japanese", ko: "Korean", id: "Indonesian", tr: "Turkish", th: "Thai", vi: "Vietnamese", nl: "Dutch",
};

/** "kn" -> "Kannada". Empty for a code that is not known, so the caller can leave the name out. */
export function languageName(code: string): string {
  return LANGUAGES[code.toLowerCase().split("-")[0]] ?? "";
}

/** The line above a translation. */
export function translatedLabel(from: string): string {
  if (from.toLowerCase() === "en") return "Already in English";
  const name = languageName(from);
  return name ? `Translated from ${name}` : "Translated to English";
}

export type TranslateFailure = "network" | "server" | "rate_limited" | "too_long" | "unavailable";

/** One plain sentence for each way a translation can fail. */
export function errorLine(reason: TranslateFailure): string {
  switch (reason) {
    case "network": return "No connection. Check your internet and try again.";
    case "rate_limited": return "Too many translations at once. Wait a moment and try again.";
    case "too_long": return "This message is too long to translate.";
    case "unavailable": return "Translation is not available right now. Try again in a moment.";
    default: return "Something went wrong while translating. Try again.";
  }
}
