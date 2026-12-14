import type { StorefrontProductV2 } from "../../lib/esmera/storefront.ts";

/** Produto Storefront mínimo para renderizar cards nos testes. */
export function storefrontProduct(
  overrides: Partial<StorefrontProductV2> = {},
): StorefrontProductV2 {
  return {
    id: "42",
    slug: "ponta-de-esmeralda",
    title: "Gelato",
    priceUnit: "cent",
    price: 49000,
    image: {
      id: "1",
      url: "/pc.jpg",
      alt: "Ponta de Esmeralda",
      width: 1200,
      height: 800,
    },
    identity: {
      name: "Gelato",
      pieceType: "Ponta de Esmeralda",
      material: "Rocha de Esmeralda Natural",
    },
    pieceType: "Ponta de Esmeralda",
    material: "Rocha de Esmeralda Natural",
    state: "available",
    isUnique: true,
    purchasable: true,
    specs: { heightMm: 180, widthMm: null, depthMm: null, weightGrams: 1200 },
    pricing: {
      mode: "fixed",
      priceCents: 49000,
      installment: { count: 12, amountCents: 4083, interestFree: true },
    },
    ...overrides,
  };
}
