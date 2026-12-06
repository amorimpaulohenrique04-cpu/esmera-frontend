import {
  optimizePayloadMediaURL,
  payloadMediaSrcSet,
} from "../../lib/esmera/mediaVariant.ts";
import ProductActions from "../../islands/ProductActions.tsx";
import WishlistButton from "../../islands/WishlistButton.tsx";
import type { EsmeraObject } from "../../lib/payload/types.ts";
import type { StorefrontProductV2 } from "../../lib/esmera/storefront.ts";
import { cardFocus } from "../../lib/esmera/cardFocus.ts";
import {
  esmeraObjectToCardViewModel,
  formatPriceCents,
  toProductCardViewModel,
} from "../../lib/esmera/productCard.ts";

export interface Props {
  item: StorefrontProductV2 | EsmeraObject;
  motionOrder?: number;
  priority?: boolean;
}

function isEsmeraObject(
  item: StorefrontProductV2 | EsmeraObject,
): item is EsmeraObject {
  return typeof item.image === "string";
}

export default function ObjectCard(
  { item, motionOrder = 0, priority = false }: Props,
) {
  const legacyItem = isEsmeraObject(item);
  const vm = legacyItem
    ? esmeraObjectToCardViewModel(item)
    : toProductCardViewModel(item);

  // Compatibilidade temporária apenas com o modal legado; a apresentação do
  // card usa o contrato Storefront quando disponível e preserva o objeto já
  // resolvido pela Home como fallback se o enriquecimento público falhar.
  const modalProduct: EsmeraObject = legacyItem ? item : {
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

  const focus = cardFocus(vm.slug);
  // Card horizontal 3:2, no formato das capas: 1 coluna no celular, 2 no
  // tablet, 3 no desktop.
  const imageSizes =
    "(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 30vw";

  // O card inteiro abre o modal: o botão de mídia cobre o card todo (CSS);
  // só o favorito fica por cima dele.
  return (
    <div
      class={`esv-product-card${vm.hoverImage ? " has-detail" : ""}${
        focus.fit === "contain" ? " is-fit-contain" : ""
      }`}
      style={focus.position !== "50% 50%"
        ? { "--card-focus": focus.position }
        : undefined}
      role="listitem"
      data-product-id={vm.id}
      data-product-slug={vm.slug}
      data-motion="reveal"
      data-motion-order={String(motionOrder)}
    >
      <ProductActions
        productId={vm.id}
        productTitle={vm.title}
        product={modalProduct}
        presentation="media"
      />

      {/* WebP gerado pelo CMS; o original fica como reserva em data-original-src. */}
      <div class="esv-product-media-wrap">
        <figure class="esv-product-media">
          <img
            class={vm.hoverImage
              ? "esv-product-image-primary"
              : "esv-product-image-static"}
            src={vm.image ? optimizePayloadMediaURL(vm.image, 800) : undefined}
            srcSet={vm.image
              ? payloadMediaSrcSet(vm.image, 1200) || undefined
              : undefined}
            data-original-src={vm.originalImage || vm.image || undefined}
            alt={vm.imageAlt}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            {...{ fetchPriority: priority ? "high" : "auto" }}
            width={1200}
            height={800}
            sizes={imageSizes}
          />
          {vm.hoverImage && (
            <img
              class="esv-product-image-detail"
              src={optimizePayloadMediaURL(vm.hoverImage, 800)}
              srcSet={payloadMediaSrcSet(vm.hoverImage, 1200) || undefined}
              data-original-src={vm.originalHoverImage || vm.hoverImage}
              alt=""
              loading="lazy"
              decoding="async"
              {...{ fetchPriority: "low" }}
              width={1200}
              height={800}
              sizes={imageSizes}
            />
          )}
        </figure>

        {vm.status.includes("SOB ENCOMENDA") && (
          <span class="esv-card-status">Sob encomenda</span>
        )}

        <WishlistButton productId={vm.id} productTitle={vm.title} />
      </div>

      <div class="esv-product-card-copy">
        {vm.material && <p class="esv-card-material">{vm.material}</p>}
        <h3 class="esv-card-title">{vm.title}</h3>
        {vm.price && <p class="esv-card-price">{vm.price}</p>}
      </div>
    </div>
  );
}
