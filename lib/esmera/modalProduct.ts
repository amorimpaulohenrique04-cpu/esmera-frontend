import type { EsmeraObject } from "../payload/types.ts";
import type { StorefrontProductV2 } from "./storefront.ts";
import { formatPriceCents } from "./productCard.ts";

/**
 * Produto mínimo que o modal da peça espera, a partir do card da Storefront.
 * O modal completa galeria e detalhes pela API ao abrir.
 */
export function toModalProduct(item: StorefrontProductV2): EsmeraObject {
  return {
    id: item.id,
    slug: item.slug,
    code: item.code ?? "",
    title: item.identity?.name ?? item.title,
    image: item.image?.url ?? "",
    alt: item.image?.alt ?? item.title,
    availability: item.availability === "unique"
      ? "unique"
      : item.state ?? "available",
    category: item.pieceType ?? undefined,
    material: item.material ?? undefined,
    subtitle: item.subtitle ?? undefined,
    detailImage: item.hoverImage?.url ?? undefined,
    gallery: [],
    attributes: [],
    priceMode: item.pricing?.mode ?? "inquiry",
    priceCents: item.pricing?.priceCents ?? item.price ?? null,
    formattedPrice: formatPriceCents(
      item.pricing?.priceCents ?? item.price ?? null,
    ) ?? "",
    isInquiry: item.pricing?.mode !== "fixed",
    variants: [],
    seo: { title: "", description: "", noindex: false },
  };
}
