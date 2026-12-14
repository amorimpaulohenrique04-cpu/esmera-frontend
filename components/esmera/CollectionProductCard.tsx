import { useState } from "preact/hooks";
import type { StorefrontProductV2 } from "../../lib/esmera/storefront.ts";
import {
  esmeraObjectToCardViewModel,
  toProductCardViewModel,
} from "../../lib/esmera/productCard.ts";
import type { EsmeraObject } from "../../lib/payload/types.ts";
import {
  optimizePayloadMediaURL,
  payloadMediaSrcSet,
} from "../../lib/esmera/mediaVariant.ts";
import { toModalProduct } from "../../lib/esmera/modalProduct.ts";
import { loadFullProduct } from "../../lib/esmera/fullProduct.ts";
import ProductActions from "../../islands/ProductActions.tsx";
import WishlistButton from "../../islands/WishlistButton.tsx";

function isEsmeraObject(
  product: StorefrontProductV2 | EsmeraObject,
): product is EsmeraObject {
  return typeof product.image === "string";
}

export default function CollectionProductCard<
  T extends StorefrontProductV2 | EsmeraObject,
>({ product, index = 0, onQuick, href, detail }: {
  product: T;
  index?: number;
  href?: string;
  /** Complemento para peças de mesmo nome na mesma lista ("Com tampa"). */
  detail?: string;
  onQuick: (product: T, origin: HTMLElement) => Promise<void> | void;
}) {
  const legacy = isEsmeraObject(product);
  const vm = legacy
    ? esmeraObjectToCardViewModel(product)
    : toProductCardViewModel(product);
  const [busy, setBusy] = useState(false);
  const modal = legacy ? product : toModalProduct(product);
  const productHref = `/produto/${encodeURIComponent(product.slug)}`;
  const warm = () => void loadFullProduct(product.slug);
  const add = async (origin: HTMLElement) => {
    if (busy) return;
    setBusy(true);
    try {
      await onQuick(product, origin);
    } finally {
      setBusy(false);
    }
  };
  return (
    <article class="collection-product-card" data-product-id={vm.id}>
      <div class="collection-card-media" onPointerEnter={warm}>
        {vm.image && (
          <img
            class="collection-card-primary"
            src={optimizePayloadMediaURL(vm.image, 800)}
            srcSet={payloadMediaSrcSet(vm.image, 1200) || undefined}
            sizes="(max-width: 1023px) 46vw, 33vw"
            alt={vm.imageAlt}
            width={800}
            height={600}
            loading={index < 6 ? "eager" : "lazy"}
            decoding="async"
          />
        )}
        {vm.hoverImage && (
          <img
            class="collection-card-hover"
            src={optimizePayloadMediaURL(vm.hoverImage, 800)}
            srcSet={payloadMediaSrcSet(vm.hoverImage, 1200) || undefined}
            sizes="(max-width: 1023px) 46vw, 33vw"
            alt=""
            width={800}
            height={600}
            loading="lazy"
            decoding="async"
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
        )}
        {href
          ? (
            <a
              href={href}
              class="esv-product-modal-trigger-media"
              aria-label={`Ver ${vm.title}`}
            />
          )
          : (
            <ProductActions
              productId={vm.id}
              productTitle={vm.title}
              product={modal}
              presentation="media"
              href={productHref}
            />
          )}
        <span class="collection-card-favorite">
          <WishlistButton
            productId={vm.id}
            productTitle={vm.title}
            productImage={vm.image || undefined}
            productPrice={vm.price}
          />
        </span>
        {vm.isPurchasable && (
          <button
            type="button"
            class="collection-card-add-desktop"
            aria-label={`Adicionar ${vm.title} ao carrinho`}
            aria-haspopup="dialog"
            aria-busy={busy}
            disabled={busy}
            onFocus={warm}
            onClick={(event) => void add(event.currentTarget)}
          >
            {busy ? "Carregando…" : "+ Adicionar ao carrinho"}
          </button>
        )}
      </div>
      <div class="collection-card-info">
        <h3 class="collection-card-name">
          {href
            ? (
              <a href={href} class="esv-product-modal-trigger-title">
                {vm.title}
              </a>
            )
            : (
              <ProductActions
                productId={vm.id}
                productTitle={vm.title}
                product={modal}
                presentation="title"
                href={productHref}
              />
            )}
          {detail && (
            <span class="collection-card-title-detail">
              <span class="esv-sr-only">,</span> {detail}
            </span>
          )}
        </h3>
        {vm.price && <span class="collection-card-price">{vm.price}</span>}
        {vm.material && <p class="collection-card-material">{vm.material}</p>}
        {vm.isPurchasable && (
          <button
            type="button"
            class="collection-card-add-mobile"
            aria-label={`Adicionar ${vm.title} ao carrinho`}
            aria-haspopup="dialog"
            aria-busy={busy}
            disabled={busy}
            onClick={(event) => void add(event.currentTarget)}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path
                d="M12 5v14M5 12h14"
                fill="none"
                stroke="currentColor"
                stroke-width="1.25"
              />
            </svg>
          </button>
        )}
      </div>
    </article>
  );
}
