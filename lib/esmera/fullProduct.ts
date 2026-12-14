import type { EsmeraObject } from "../payload/types.ts";

/** Ficha completa (variações, frases) para a compra rápida, com cache. */
const fullProducts = new Map<string, Promise<EsmeraObject | null>>();

export function loadFullProduct(slug: string): Promise<EsmeraObject | null> {
  const cached = fullProducts.get(slug);
  if (cached) return cached;
  const pending = fetch(
    `/api/esmera-product-detail?slug=${encodeURIComponent(slug)}&full=1`,
    { headers: { accept: "application/json" } },
  ).then(async (response) => {
    if (!response.ok) throw new Error("detail failed");
    const data = await response.json() as { fullProduct?: EsmeraObject };
    return data.fullProduct ?? null;
  }).catch(() => {
    fullProducts.delete(slug);
    return null;
  });
  fullProducts.set(slug, pending);
  return pending;
}
