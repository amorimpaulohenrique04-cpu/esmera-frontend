import type { FramePersonalization } from "./framePersonalization.ts";
import type { EsmeraObject } from "../payload/types.ts";

/** Linha do carrinho como fica gravada em `localStorage` (`esmera-cart-v2`). */
export type StoredCartItem = {
  id: string;
  slug: string;
  title: string;
  /** Complemento do nome no cadastro ("Com tampa"); carrinhos antigos não têm. */
  subtitle?: string;
  image: string;
  alt: string;
  availability: EsmeraObject["availability"];
  priceMode: "fixed" | "inquiry";
  priceCents: number | null;
  formattedPrice: string;
  quantity: number;
  personalization?: FramePersonalization;
  variant?: {
    sku: string;
    label: string;
    priceMode: "fixed" | "inquiry";
    priceCents: number | null;
    formattedPrice: string;
  };
};

/** Reconstrói o produto mínimo que o carrinho precisa a partir da linha gravada. */
export function storedToProduct(item: StoredCartItem): EsmeraObject {
  return {
    id: item.id,
    slug: item.slug,
    code: "",
    title: item.title,
    subtitle: item.subtitle,
    image: item.image,
    alt: item.alt,
    gallery: [{
      url: item.image,
      alt: item.alt,
      key: "cart",
      role: "cover",
    }],
    availability: item.availability,
    attributes: [],
    priceMode: item.priceMode,
    priceCents: item.priceCents,
    formattedPrice: item.formattedPrice,
    isInquiry: item.priceMode === "inquiry",
    variants: [],
    seo: { title: "", description: "", noindex: false },
    price: item.formattedPrice,
  };
}
