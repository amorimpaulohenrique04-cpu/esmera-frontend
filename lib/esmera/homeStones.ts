import { fetchStorefrontCollection } from "./storefront.ts";
import type { StorefrontCategory } from "../payload/navigation.ts";

/** Uma coleção por pedra, como aparece no índice da home. */
export interface HomeStone {
  label: string;
  href: string;
  image: string;
  alt: string;
  count: number;
}

const ROOT_SLUG = "colecoes";
const TTL_MS = 120_000;
const TIMEOUT_MS = 4_000;

let cache: { key: string; at: number; stones: HomeStone[] } | null = null;

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();
}

/** Subcategorias de "Coleções" no menu publicado, na ordem do CMS. */
export function stoneCategories(
  categories: StorefrontCategory[],
): StorefrontCategory[] {
  const root = categories.find((category) =>
    !category.parentId &&
    (category.slug === ROOT_SLUG ||
      fold(category.label || category.title) === "colecoes")
  );
  if (!root) return [];
  return categories
    .filter((category) =>
      category.parentId === root.id && !category.external &&
      category.nodeType !== "editorial"
    )
    .sort((a, b) => a.order - b.order);
}

async function loadStone(
  category: StorefrontCategory,
): Promise<HomeStone | null> {
  const params = new URLSearchParams({ limit: "1", page: "1" });
  const response = await fetchStorefrontCollection(category.slug, params, {
    timeoutMs: TIMEOUT_MS,
  });
  const count = response.pagination?.totalDocs ?? 0;
  const media = category.image ?? response.category?.image ??
    response.items[0]?.image ?? null;
  if (!count || !media?.url) return null;
  return {
    label: category.label || category.title,
    href: category.href,
    image: media.url,
    alt: media.alt || "",
    count,
  };
}

/**
 * Coleções por pedra com foto e número de peças. Uma coleção que falhar
 * ou vier vazia sai da lista sem derrubar a home; o resultado fica em
 * memória por dois minutos para a home não repetir as chamadas.
 */
export async function loadHomeStones(
  categories: StorefrontCategory[],
): Promise<HomeStone[]> {
  const stones = stoneCategories(categories);
  if (stones.length === 0) return [];
  const key = stones.map((category) => category.slug).join(",");
  if (cache && cache.key === key && Date.now() - cache.at < TTL_MS) {
    return cache.stones;
  }
  const settled = await Promise.allSettled(stones.map(loadStone));
  // Mais peças primeiro; "Outras" sempre por último.
  const isOther = (stone: HomeStone) => fold(stone.label).startsWith("outra");
  const result = settled
    .flatMap((item) =>
      item.status === "fulfilled" && item.value ? [item.value] : []
    )
    .sort((a, b) =>
      Number(isOther(a)) - Number(isOther(b)) || b.count - a.count
    )
    .map((stone) =>
      isOther(stone) ? { ...stone, label: "Mais pedras" } : stone
    );
  if (result.length > 0) cache = { key, at: Date.now(), stones: result };
  return result;
}
