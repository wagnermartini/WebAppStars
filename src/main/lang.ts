// Interface languages. Files live in i18n/<code>.json; English is the reference and the fallback.
export const LANGUAGES: Array<{ code: string; label: string }> = [
  { code: "en", label: "English" },
  { code: "pt-PT", label: "Português (Portugal)" },
  { code: "pt-BR", label: "Português (Brasil)" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" }
];

export const CODES = LANGUAGES.map((l) => l.code);

export function isSupported(code: string): boolean {
  return CODES.includes(code);
}

// Picks the interface language for a system locale such as "pt_BR", "de-AT" or "en-US".
export function fromLocale(locale: string): string {
  const l = locale.replace("_", "-").toLowerCase();
  if (l === "pt-br") return "pt-BR";
  if (l.startsWith("pt")) return "pt-PT";
  for (const base of ["es", "fr", "de", "it"]) if (l === base || l.startsWith(base + "-")) return base;
  return "en";
}
