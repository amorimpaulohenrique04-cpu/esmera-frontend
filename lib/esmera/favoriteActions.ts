import { isFramePersonalizationProduct } from "./framePersonalization.ts";
import type { EsmeraObject } from "../payload/types.ts";

/**
 * O que o botão de uma peça salva faz:
 * - "bag": entra direto na sacola;
 * - "inquiry": preço sob consulta, abre a peça para consultar;
 * - "personalize": precisa de personalização, abre a peça;
 * - "choose": precisa escolher uma variação, abre a peça;
 * - "archive": indisponível, sem ação.
 */
export type FavoriteAction =
  | "bag"
  | "inquiry"
  | "personalize"
  | "choose"
  | "archive";

export function favoriteAction(product: EsmeraObject): FavoriteAction {
  if (product.availability === "archive") return "archive";
  if (product.isInquiry) return "inquiry";
  if (isFramePersonalizationProduct(product)) return "personalize";
  const variants = product.variants ?? [];
  // Peça simples entra direto; com variações, só se houver uma disponível.
  if (variants.length > 0 && variants.every((variant) => variant.disabled)) {
    return "archive";
  }
  const available = variants.filter((variant) => !variant.disabled);
  if (available.length > 1) return "choose";
  if (available[0]?.isInquiry || available[0]?.priceMode === "inquiry") {
    return "inquiry";
  }
  return "bag";
}

export function favoritePriceLabel(product: EsmeraObject): string {
  return product.isInquiry ? "Sob consulta" : product.formattedPrice;
}

/** Só confirma a inclusão quando a sacola existente reconhece o pedido. */
export function addFavoriteToBag(
  product: EsmeraObject,
  deferOpen = true,
): boolean {
  if (favoriteAction(product) !== "bag") return false;
  let added = false;
  globalThis.dispatchEvent(
    new CustomEvent("esmera:add-to-enquiry", {
      detail: {
        product,
        deferOpen,
        onAdded: () => {
          added = true;
        },
      },
    }),
  );
  return added;
}

export function showFavoritesToast(
  text: string,
  action?: { label: string; run: () => void },
): void {
  globalThis.dispatchEvent(
    new CustomEvent("esmera:favorites-toast", { detail: { text, action } }),
  );
}
