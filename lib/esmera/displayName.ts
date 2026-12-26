const LOWERCASE_WORDS = new Set(["e", "de", "da", "do", "das", "dos", "em"]);

/**
 * "MESA & SERVIR" → "Mesa & Servir"; "coleções" → "Coleções".
 * Category names come uppercase (or lowercase) from the CMS; the site shows
 * them in title case, with connectors in lowercase.
 */
export function categoryDisplayName(value: string): string {
  const text = value.trim();
  // Already written with mixed case in the CMS ("Porta-algodão e cotonete"):
  // keep it, only make sure it starts with a capital.
  if (/\p{Ll}/u.test(text) && /\p{Lu}/u.test(text)) {
    return text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);
  }
  return text.toLocaleLowerCase("pt-BR").split(/\s+/).map(
    (word, index) =>
      index > 0 && LOWERCASE_WORDS.has(word)
        ? word
        : word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1),
  ).join(" ");
}

/** Browser-tab title for a page: "Esculturas · Esméra". */
export function pageTitle(name: string, siteName = "Esméra"): string {
  const display = categoryDisplayName(name);
  return display ? `${display} · ${siteName}` : siteName;
}
