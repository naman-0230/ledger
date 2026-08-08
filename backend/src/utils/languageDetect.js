/**
 * Simple language detector
 * Uses character/word heuristics — no external library
 * Detects: en, es, fr, de, hi, ar, zh, ja, ko, pt, it, ru, and 'unknown'
 */

const SCRIPT_RANGES = [
  { lang: "ar", regex: /[\u0600-\u06FF\u0750-\u077F]/ },              // Arabic
  { lang: "hi", regex: /[\u0900-\u097F]/ },                            // Devanagari (Hindi/Marathi/Sanskrit)
  { lang: "zh", regex: /[\u4E00-\u9FFF]/ },                            // Chinese
  { lang: "ja", regex: /[\u3040-\u309F\u30A0-\u30FF]/ },              // Japanese kana
  { lang: "ko", regex: /[\uAC00-\uD7AF]/ },                            // Korean Hangul
  { lang: "ru", regex: /[\u0400-\u04FF]/ },                            // Cyrillic (Russian etc)
];

// Common word patterns for Latin-alphabet languages
const WORD_HINTS = {
  es: /\b(el|la|los|las|de|para|con|una|por|que|es|está|estar|ser|muy)\b/gi,
  fr: /\b(le|la|les|de|des|un|une|est|être|pour|avec|que|dans|sur)\b/gi,
  de: /\b(der|die|das|und|ist|für|mit|nicht|ein|eine|von|auf|zu|sich)\b/gi,
  pt: /\b(o|a|os|as|de|para|com|uma|por|que|é|está|ser|muito|não)\b/gi,
  it: /\b(il|la|lo|gli|di|per|con|una|che|è|essere|molto|non|del)\b/gi,
  en: /\b(the|is|are|was|were|have|has|had|will|would|could|should|and|or|but|for|with|this|that|these|those)\b/gi,
};

/**
 * Detect language from text sample
 * Returns 2-letter code or 'unknown'
 */
export function detectLanguage(text) {
  if (!text || typeof text !== "string") return "unknown";

  // Sample first 2000 chars for speed
  const sample = text.slice(0, 2000);

  // 1. Check for non-Latin scripts first (highest confidence)
  for (const { lang, regex } of SCRIPT_RANGES) {
    const matches = sample.match(new RegExp(regex.source, "g"));
    if (matches && matches.length >= 5) {
      return lang;
    }
  }

  // 2. For Latin scripts, count common word matches
  const scores = {};
  for (const [lang, pattern] of Object.entries(WORD_HINTS)) {
    const matches = sample.match(pattern);
    scores[lang] = matches ? matches.length : 0;
  }

  // Pick language with highest score
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topLang, topScore] = sorted[0] || ["unknown", 0];

  // Need at least 3 hits to be confident
  if (topScore < 3) return "unknown";

  return topLang;
}