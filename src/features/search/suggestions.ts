// English constants on purpose: the href carries the English word, only the label is translated.
export const SUGGESTION_WORDS = ["nutritionist", "plumber", "investor", "founder", "cafe"] as const;

export type SuggestionWord = (typeof SUGGESTION_WORDS)[number];

export const suggestionHref = (word: SuggestionWord): string => `/search?q=${word}`;
