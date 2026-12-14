import type { EsmeraObject } from "../payload/types.ts";
import { normalizeWishlistIds } from "./wishlist.ts";

const pending = new Map<string, Promise<EsmeraObject[]>>();

/** O endpoint aceita 40 IDs por pedido; listas maiores preservam todas as peças. */
export async function loadFavoriteProducts(
  ids: string[],
): Promise<EsmeraObject[]> {
  const valid = normalizeWishlistIds(ids);
  const batches: Promise<EsmeraObject[]>[] = [];
  for (let start = 0; start < valid.length; start += 40) {
    const key = valid.slice(start, start + 40).join(",");
    let request = pending.get(key);
    if (!request) {
      request = (async () => {
        const response = await fetch(
          `/api/esmera-favorites?ids=${encodeURIComponent(key)}`,
          {
            headers: { accept: "application/json" },
          },
        );
        if (!response.ok) throw new Error("favorites unavailable");
        const data = await response.json() as { items?: EsmeraObject[] };
        if (!Array.isArray(data.items)) {
          throw new Error("invalid favorites response");
        }
        return data.items;
      })();
      pending.set(key, request);
      const current = request;
      void request.then(() => pending.delete(key), () => {
        if (pending.get(key) === current) pending.delete(key);
      });
    }
    batches.push(request);
  }
  return (await Promise.all(batches)).flat();
}
