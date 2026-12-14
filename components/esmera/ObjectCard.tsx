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
  toProductCardViewModel,
} from "../../lib/esmera/productCard.ts";
import { toModalProduct } from "../../lib/esmera/modalProduct.ts";

export interface Props {
  item: StorefrontProductV2 | EsmeraObject;
  motionOrder?: number;
  priority?: boolean;
  /** Complemento do nome (o subtítulo do cadastro), para separar peças de
   * mesmo nome na mesma vitrine. */
  detail?: string;
}

function isEsmeraObject(
  item: StorefrontProductV2 | EsmeraObject,
): item is EsmeraObject {
  return typeof item.image === "string";
}

export default function ObjectCard(
  { item, motionOrder = 0, priority = false, detail }: Props,
) {
  const legacyItem = isEsmeraObject(item);
  const vm = legacyItem
    ? esmeraObjectToCardViewModel(item)
    : toProductCardViewModel(item);

  // Compatibilidade temporária apenas com o modal legado; a apresentação do
  // card usa o contrato Storefront quando disponível e preserva o objeto já
  // resolvido pela Home como fallback se o enriquecimento público falhar.
  const modalProduct: EsmeraObject = legacyItem ? item : toModalProduct(item);

  const focus = cardFocus(vm.slug);
  // Card horizontal 3:2, no formato das capas: 1 coluna no celular, 2 no
  // tablet, 3 no desktop.
  const imageSizes = "(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 30vw";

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
        href={`/produto/${encodeURIComponent(vm.slug)}`}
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

        <WishlistButton
          productId={vm.id}
          productTitle={vm.title}
          productImage={vm.image || undefined}
          productPrice={vm.price}
        />
      </div>

      <div class="esv-product-card-copy">
        {vm.material && <p class="esv-card-material">{vm.material}</p>}
        <h3 class="esv-card-title">
          {vm.title}
          {detail && (
            <span class="esv-card-title-detail">
              <span class="esv-sr-only">,</span> {detail}
            </span>
          )}
        </h3>
        {vm.price && <p class="esv-card-price">{vm.price}</p>}
      </div>
    </div>
  );
}

/**
 * Subtítulo de cada peça cujo nome se repete na lista: só essas ganham o
 * complemento no card ("· Com tampa", "· Sem tampa").
 */
export function repeatedTitleDetails(
  items: Array<StorefrontProductV2 | EsmeraObject>,
): Map<string, string> {
  const name = (item: StorefrontProductV2 | EsmeraObject) =>
    (isEsmeraObject(item) ? item.title : item.identity?.name ?? item.title)
      .trim().toLowerCase();
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(name(item), (counts.get(name(item)) ?? 0) + 1);
  }
  const details = new Map<string, string>();
  for (const item of items) {
    const subtitle = item.subtitle?.trim();
    if (subtitle && (counts.get(name(item)) ?? 0) > 1) {
      details.set(item.id, subtitle);
    }
  }
  return details;
}
