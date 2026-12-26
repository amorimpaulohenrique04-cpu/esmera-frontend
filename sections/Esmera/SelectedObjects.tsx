import Arrow from "../../components/esmera/Arrow.tsx";
import ObjectCard from "../../components/esmera/ObjectCard.tsx";
import HomeShelfTabs from "../../islands/HomeShelfTabs.tsx";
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
 * Destaques da home (Fase 5): três peças em grade uniforme, todas com a
 * mesma largura e foto 4:5. Com `arrivals`, a mesma seção ganha a aba
 * "Recém-chegadas" (também três peças), no lugar de uma faixa separada.
 */
export default function SelectedObjects(
  props: Props & {
    resolvedHome?: ResolvedHome;
    storefrontProducts?: CuratedProduct[];
    arrivals?: StorefrontProductV2[];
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
  const arrivals = (props.arrivals ?? []).slice(0, 3);
  const tabbed = arrivals.length === 3 && curatedProducts.length > 0;

  return (
    <section
      id="selection"
      class="esv-selected esh-trio-section"
      aria-labelledby="esv-selected-title"
    >
      <div class="esv-shell">
        {
          /* Mesmo cabeçalho de "Para cada ambiente.": chapéu e título
            visíveis. A primeira aba vira "Destaques" para não repetir o
            chapéu. */
        }
        <header class="esh-ambient-head">
          {eyebrow && <p class="esv-kicker">{eyebrow}</p>}
          <h2 id="esv-selected-title" class="esh-ambient-title">
            {title.replace(/\s*\n\s*/g, " ")}
          </h2>
        </header>
        {tabbed
          ? (
            <HomeShelfTabs
              tabs={[
                {
                  panelId: "objects",
                  label: "Destaques",
                  href: collectionHref,
                  linkLabel: collectionLabel || "Ver a coleção",
                },
                {
                  panelId: "arrivals",
                  label: "Recém-chegadas",
                  href: "/colecao?sort=newest",
                  linkLabel: "Ver todas as peças",
                },
              ]}
            />
          )
          : collectionLabel && collectionHref && (
            <div class="esh-shelf-bar">
              <a class="esv-text-link" href={collectionHref}>
                {collectionLabel} <Arrow size={13} direction="right" />
              </a>
            </div>
          )}

        <div class="esh-shelf-stage">
          {curatedProducts.length > 0
            ? (
              <div
                id="objects"
                class="esh-shelf-panel"
                role={tabbed ? "tabpanel" : undefined}
                aria-labelledby={tabbed ? "objects-tab" : undefined}
              >
                <div
                  class="esv-product-shelf esh-grid is-cols-3"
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
              </div>
            )
            : (
              <p class="esh-empty" role="status">
                Objetos temporariamente indisponíveis.
              </p>
            )}
          {tabbed && (
            <div
              id="arrivals"
              class="esh-shelf-panel"
              role="tabpanel"
              aria-labelledby="arrivals-tab"
              hidden
            >
              <div class="esv-product-shelf esh-grid is-cols-3" role="list">
                {arrivals.map((item, index) => (
                  <ObjectCard key={item.id} item={item} motionOrder={index} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
