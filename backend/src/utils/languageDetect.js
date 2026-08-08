/**
 * Simple language detector — refined
 * Better English detection, less false-positive Portuguese/Italian
 */

const SCRIPT_RANGES = [
  { lang: "ar", regex: /[\u0600-\u06FF\u0750-\u077F]/ },
  { lang: "hi", regex: /[\u0900-\u097F]/ },
  { lang: "zh", regex: /[\u4E00-\u9FFF]/ },
  { lang: "ja", regex: /[\u3040-\u309F\u30A0-\u30FF]/ },
  { lang: "ko", regex: /[\uAC00-\uD7AF]/ },
  { lang: "ru", regex: /[\u0400-\u04FF]/ },
];

// Weighted word lists — high-confidence markers for each language
const LANGUAGE_MARKERS = {
  en: {
    strong: /\b(the|and|is|are|was|were|have|has|will|would|should|could|about|which|there|their|these|those|been|being)\b/gi,
    medium: /\b(this|that|from|with|your|our|any|all|not|but|can|not|for|you|not)\b/gi,
    weight: 1.0,
  },
  es: {
    strong: /\b(está|están|también|porque|cuando|hasta|siempre|nunca|través|mientras|donde)\b/gi,
    medium: /\b(el|la|los|las|una|por|que|es|ser|con|para|más|muy|pero|sobre|como)\b/gi,
    weight: 1.0,
  },
  fr: {
    strong: /\b(être|avoir|dans|pour|avec|sont|leur|leurs|comme|aussi|toujours|jamais|beaucoup)\b/gi,
    medium: /\b(le|la|les|de|des|un|une|est|que|qui|se|ce|ne|pas|sur|par|plus)\b/gi,
    weight: 1.0,
  },
  de: {
    strong: /\b(nicht|auch|aber|noch|schon|werden|können|sollte|müssen|zwischen|während|obwohl)\b/gi,
    medium: /\b(der|die|das|und|ist|für|mit|ein|eine|von|auf|zu|sich|dem|des)\b/gi,
    weight: 1.0,
  },
  pt: {
    strong: /\b(está|estão|também|porque|quando|através|enquanto|onde|sempre|nunca|muito|bastante)\b/gi,
    medium: /\b(o|a|os|as|de|para|com|uma|que|é|não|em|do|da|no|na)\b/gi,
    weight: 0.8, // reduce PT weight to avoid false positives vs EN
  },
  it: {
    strong: /\b(essere|avere|questo|quello|molto|anche|sempre|mai|dopo|prima|durante|attraverso)\b/gi,
    medium: /\b(il|la|lo|gli|di|per|con|una|che|è|non|del|nel|sul)\b/gi,
    weight: 0.8,
  },
};

export function detectLanguage(text) {
  if (!text || typeof text !== "string") return "unknown";

  const sample = text.slice(0, 3000);

  // 1. Non-Latin scripts first
  for (const { lang, regex } of SCRIPT_RANGES) {
    const matches = sample.match(new RegExp(regex.source, "g"));
    if (matches && matches.length >= 5) {
      return lang;
    }
  }

  // 2. Score each language: strong words × 3 + medium × 1
  const scores = {};
  for (const [lang, { strong, medium, weight }] of Object.entries(LANGUAGE_MARKERS)) {
    const strongMatches = sample.match(strong)?.length || 0;
    const mediumMatches = sample.match(medium)?.length || 0;
    scores[lang] = (strongMatches * 3 + mediumMatches * 1) * weight;
  }

  // Find top
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topLang, topScore] = sorted[0] || ["unknown", 0];

  // Need at least 5 weighted hits to be confident
  if (topScore < 5) return "unknown";

  // Require top to be at least 1.5x the second — otherwise it's ambiguous, default English
  const [, secondScore] = sorted[1] || ["", 0];
  if (topScore < secondScore * 1.5) {
    // Ambiguous — if English is in the top 2, prefer English
    const enInTop2 = sorted.slice(0, 2).some(([lang]) => lang === "en");
    return enInTop2 ? "en" : topLang;
  }

  return topLang;
}