/**
 * Catálogo inteiro para a página de coleção editorial: a vitrine filtra e
 * ordena no navegador, como no modelo aprovado. Usado por /colecao e
 * /colecao/[slug].
 */
import {
  fetchStorefrontProducts,
  type StorefrontProductsV2,
  type StorefrontProductV2,
} from "./storefront.ts";
import { storefrontParams } from "../payload/loaders.ts";
import type { CollectionFacet } from "./collectionEditorial.ts";

export interface EditorialCatalog {
  first: StorefrontProductsV2;
  products: StorefrontProductV2[];
  facets: CollectionFacet[];
  /** Ids na ordem "mais recentes" do catálogo (vazio se indisponível). */
  newest: string[];
}

async function loadAll(sort: "editorial" | "newest") {
  const page = (number: number) =>
    fetchStorefrontProducts(
      storefrontParams({ limit: 48, page: number, sort }),
    );
  const first = await page(1);
  const rest = await Promise.all(
    Array.from(
      { length: Math.max(0, first.pagination.totalPages - 1) },
      (_, index) => page(index + 2),
    ),
  );
  return { first, items: [first, ...rest].flatMap((r) => r.items) };
}

function readFacets(response: StorefrontProductsV2): CollectionFacet[] {
  const raw = (response.facets as { categories?: unknown }).categories;
  return Array.isArray(raw)
    ? raw.flatMap((item) => {
      const facet = item as Partial<CollectionFacet>;
      return typeof facet.value === "string" && typeof facet.label === "string"
        ? [{ value: facet.value, label: facet.label, count: facet.count ?? 0 }]
        : [];
    })
    : [];
}

export async function loadEditorialCatalog(): Promise<EditorialCatalog> {
  const [editorial, newest] = await Promise.all([
    loadAll("editorial"),
    loadAll("newest").catch(() => null),
  ]);
  return {
    first: editorial.first,
    products: editorial.items,
    facets: readFacets(editorial.first),
    newest: newest?.items.map((item) => item.id) ?? [],
  };
}
