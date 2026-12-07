import Arrow from "../../components/esmera/Arrow.tsx";
import ObjectCard from "../../components/esmera/ObjectCard.tsx";
import {
  loadResolvedHome,
  type ResolvedHome,
} from "../../lib/esmera/homeData.ts";
import type { StorefrontProductV2 } from "../../lib/esmera/storefront.ts";
import type { EsmeraObject } from "../../lib/payload/types.ts";

export interface Props {
  eyebrow?: string;
  title?: string;
  /** @format textarea */
  text?: string;
  /** @maxItems 4 */
  products?: EsmeraObject[];
  collectionLabel?: string;
  collectionHref?: string;
}

type CuratedProduct = StorefrontProductV2 | EsmeraObject;

function hasRenderableImage(product: CuratedProduct): boolean {
  return typeof product.image === "string"
    ? product.image.trim().length > 0
    : Boolean(product.image?.url);
}

export const loader = async (props: Props) => {
  const resolvedHome = await loadResolvedHome();

  return {
    ...props,
    resolvedHome,
    storefrontProducts:
      (resolvedHome.selectedObjects?.products ?? props.products ?? [])
        .slice(0, 4),
  };
};

/**
 * Seleção da home em trio assimétrico (protótipo, Fase 4): duas peças
 * menores e a última larga, ocupando metade da linha.
 */
export default function SelectedObjects(
  props: Props & {
    resolvedHome?: ResolvedHome;
    storefrontProducts?: CuratedProduct[];
  },
) {
  if (props.resolvedHome?.selectedObjects === null) return null;
  const source = props.resolvedHome?.selectedObjects ?? props;
  const {
    eyebrow = "Seleção",
    title = "Objetos de\npresença singular.",
    collectionLabel = "Ver a coleção",
    collectionHref = "/colecao",
  } = source;
  const curatedProducts = (props.storefrontProducts ?? source.products ?? [])
    .filter((product) =>
      Boolean(
        product.id && product.slug && product.title &&
          hasRenderableImage(product),
      )
    )
    .slice(0, 3);
  const heading = [eyebrow, title.replace(/\s*\n\s*/g, " ")]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      id="selection"
      class="esv-selected esh-trio-section"
      aria-labelledby="esv-selected-title"
    >
      <div class="esv-shell">
        <div class="esh-section-bar">
          <h2 id="esv-selected-title">{heading}</h2>
          {collectionLabel && collectionHref && (
            <a class="esv-text-link" href={collectionHref}>
              {collectionLabel} <Arrow size={13} />
            </a>
          )}
        </div>

        {curatedProducts.length > 0
          ? (
            <div
              id="objects"
              class={`esv-product-shelf esh-trio is-count-${curatedProducts.length}`}
              role="list"
            >
              {curatedProducts.map((item, index) => (
                <ObjectCard
                  key={item.id}
                  item={item}
                  motionOrder={index}
                />
              ))}
            </div>
          )
          : (
            <p class="esh-empty" role="status">
              Objetos temporariamente indisponíveis.
            </p>
          )}
      </div>
    </section>
  );
}
