import type { EsmeraObject } from "../payload/types.ts";
import type { StorefrontProductV2 } from "./storefront.ts";

type Named = StorefrontProductV2 | EsmeraObject;

const displayName = (item: Named) =>
  (typeof item.image === "string"
    ? item.title
    : (item as StorefrontProductV2).identity?.name ?? item.title)
    .trim().toLowerCase();

/**
 * Subtítulo de cada peça cujo nome se repete na lista: só essas ganham o
 * complemento no card ("· Com tampa", "· Sem tampa").
 */
export function repeatedTitleDetails(items: Named[]): Map<string, string> {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(displayName(item), (counts.get(displayName(item)) ?? 0) + 1);
  }
  const details = new Map<string, string>();
  for (const item of items) {
    const subtitle = item.subtitle?.trim();
    if (subtitle && (counts.get(displayName(item)) ?? 0) > 1) {
      details.set(item.id, subtitle);
    }
  }
  return details;
}
