import type { Handlers, PageProps } from "$fresh/server.ts";
import { asset, Head } from "$fresh/runtime.ts";
import StorefrontLayout from "../../components/esmera/StorefrontLayout.tsx";
import {
  fetchStorefrontCollection,
  type StorefrontMediaV2,
} from "../../lib/esmera/storefront.ts";
import {
  buildCatalogQuery,
  type CatalogFilter,
  hasCollectionRefinements,
  normalizeVisibleFilters,
} from "../../lib/payload/catalog.ts";
import { isPayloadAPIError } from "../../lib/payload/errors.ts";
import { storefrontParams } from "../../lib/payload/loaders.ts";
import { getPageChrome } from "../../lib/payload/pageData.ts";
import type { StorefrontProductV2 } from "../../lib/esmera/storefront.ts";
import type { SEOModel } from "../../lib/payload/types.ts";
import {
  type MaterialFacet,
  normalizeMaterials,
  resolveMaterialFilterKeys,
} from "../../loaders/Esmera/MaterialFacets.ts";
import Collection from "../../sections/Esmera/Collection.tsx";
import GiftEdition from "../../islands/GiftEdition.tsx";
import { resolveShell } from "../../lib/esmera/shellData.ts";
import {
  buildGiftLine,
  collectGiftLineSources,
  GIFT_LINE_SLUG,
  type GiftLineViewModel,
} from "../../lib/esmera/giftLine.ts";
import { fetchStorefrontProduct } from "../../lib/esmera/storefront.ts";
import { pageTitle } from "../../lib/esmera/displayName.ts";
import {
  ambientPhotoFor,
  ambientTileFor,
} from "../../lib/esmera/collectionAmbient.ts";
import {
  type SubcategoryNav,
  subcategoryNav,
} from "../../lib/esmera/subcategories.ts";
import {
  type EditorialCatalog,
  loadEditorialCatalog,
} from "../../lib/esmera/collectionCatalog.ts";
import {
  type CollectionState,
  stateForSlug,
} from "../../lib/esmera/collectionEditorial.ts";
import CollectionEditorial from "../../islands/CollectionEditorial.tsx";

interface Data {
  category: {
    id: string;
    title: string;
    description: string;
    seo: SEOModel;
  } | null;
  products: StorefrontProductV2[];
  chrome: Awaited<ReturnType<typeof getPageChrome>>;
  seo: SEOModel;
  visibleFilters: CatalogFilter[];
  query: ReturnType<typeof buildCatalogQuery>;
  totalDocs: number;
  totalPages: number;
  hasNextPage: boolean;
  baseHref: string;
  slug: string;
  materials: MaterialFacet[];
  giftLine?: GiftLineViewModel | null;
  giftLineCover?: StorefrontMediaV2 | null;
  subnav?: SubcategoryNav | null;
  /** Página de coleção editorial (o modelo aprovado), já filtrada. */
  editorial?: {
    catalog: Omit<EditorialCatalog, "first">;
    initial: CollectionState;
  } | null;
}

/** Coleções até este tamanho chegam inteiras na primeira carga. */
const SHOW_ALL_UP_TO = 30;

const COLLECTION_FILTERS: CatalogFilter[] = [
  "material",
  "availability",
  "sort",
];

type CollectionSEO = {
  title?: string | null;
  description?: string | null;
  canonical?: string | null;
  noIndex?: boolean;
  socialImage?: StorefrontMediaV2 | null;
};

export const handler: Handlers<Data> = {
  async GET(req, ctx) {
    const chrome = await getPageChrome();
    const url = new URL(req.url);
    const query = buildCatalogQuery(url, COLLECTION_FILTERS, []);
    // O catálogo inteiro segue em paralelo; se falhar, fica a coleção antiga.
    const catalogPending = loadEditorialCatalog().catch((error) => {
      console.error("Catálogo editorial indisponível", error);
      return null;
    });

    try {
      const collectionParams = (limit: number) =>
        storefrontParams({
          limit,
          page: query.page,
          sort: query.payloadSort,
          q: query.q.length >= 2 ? query.q : undefined,
          material: query.materials.length
            ? query.materials.join(",")
            : undefined,
          availability: query.availability || undefined,
        });
      let response = await fetchStorefrontCollection(
        ctx.params.slug,
        collectionParams(24),
      );
      if (
        query.page === 1 && response.pagination.hasNextPage &&
        response.pagination.totalDocs <= SHOW_ALL_UP_TO
      ) {
        response = await fetchStorefrontCollection(
          ctx.params.slug,
          collectionParams(SHOW_ALL_UP_TO),
        );
      }

      const rawSEO = response.category.seo as CollectionSEO | null | undefined;
      const categorySEO: SEOModel = {
        title: rawSEO?.title || pageTitle(response.category.title),
        description: rawSEO?.description || response.category.description ||
          "",
        image: rawSEO?.socialImage?.url,
        canonical: rawSEO?.canonical || undefined,
        noindex: rawSEO?.noIndex === true,
      };
      const category = {
        id: response.category.id,
        title: response.category.title,
        description: response.category.description || "",
        seo: categorySEO,
      };
      const visibleFilters = normalizeVisibleFilters(
        response.category.visibleFilters,
      ).filter((filter) => filter !== "category");
      const materials = normalizeMaterials(
        (response.facets as { materials?: unknown }).materials,
        12,
      );

      // Só a vitrine limpa de Presenteáveis usa a página editorial. Com filtros,
      // ou se os dados vierem incompletos, segue a coleção padrão.
      let giftLine: GiftLineViewModel | null = null;
      if (
        ctx.params.slug === GIFT_LINE_SLUG && response.items.length > 0 &&
        !hasCollectionRefinements(query)
      ) {
        try {
          giftLine = buildGiftLine(
            await collectGiftLineSources(
              response,
              (page) =>
                fetchStorefrontCollection(
                  GIFT_LINE_SLUG,
                  storefrontParams({
                    limit: 24,
                    page,
                    sort: query.payloadSort,
                  }),
                ),
              async (slug) => (await fetchStorefrontProduct(slug)).product,
            ),
          );
        } catch (error) {
          console.error("Linha Presenteável indisponível", error);
        }
      }

      const catalog = giftLine ? null : await catalogPending;
      const initial = catalog
        ? stateForSlug(ctx.params.slug, url.searchParams, catalog.facets)
        : null;
      const editorial = catalog && initial
        ? {
          catalog: {
            products: catalog.products,
            facets: catalog.facets,
            newest: catalog.newest,
          },
          initial,
        }
        : null;

      return ctx.render({
        editorial,
        giftLine,
        giftLineCover: response.category.image ?? null,
        category,
        products: response.items,
        chrome,
        seo: {
          ...categorySEO,
          canonical: categorySEO.canonical || `${url.origin}${url.pathname}`,
          noindex: categorySEO.noindex || hasCollectionRefinements(query) ||
            [...url.searchParams.keys()].length > 0,
        },
        visibleFilters,
        query,
        totalDocs: response.pagination.totalDocs,
        totalPages: response.pagination.totalPages,
        hasNextPage: response.pagination.hasNextPage,
        baseHref: `${url.pathname}${url.search}`,
        slug: ctx.params.slug,
        materials,
        subnav: subcategoryNav(chrome.catalogCategories ?? [], ctx.params.slug),
      });
    } catch (error) {
      const status = isPayloadAPIError(error) && error.status === 404
        ? 404
        : 502;
      return ctx.render({
        category: null,
        products: [],
        chrome,
        seo: {
          title: status === 404
            ? "Categoria não encontrada"
            : "Coleção temporariamente indisponível",
          description: "",
          noindex: true,
        },
        visibleFilters: [],
        query,
        totalDocs: 0,
        totalPages: 0,
        hasNextPage: false,
        baseHref: url.pathname,
        slug: ctx.params.slug,
        materials: [],
      }, { status });
    }
  },
};

export default function CategoryRoute({ data }: PageProps<Data>) {
  const categories = data.chrome.catalogCategories ?? [];
  const ambient = ambientPhotoFor(categories, data.slug);
  // A foto cadastrada na categoria do CMS vem antes da foto da home.
  const opening = data.giftLineCover?.url
    ? {
      url: data.giftLineCover.url,
      alt: data.giftLineCover.alt ?? "",
      position: "50% 50%",
    }
    : ambient;
  const tile = ambientTileFor(categories, data.slug, opening);
  return (
    <StorefrontLayout {...data.chrome} seo={data.seo}>
      {data.category && data.editorial
        ? (
          <>
            <Head>
              <link
                rel="stylesheet"
                href={asset(
                  "/css/pages/colecao-editorial.css?v=2026-12-09-vitrine-5",
                )}
              />
              <link
                rel="stylesheet"
                href={asset(
                  "/css/pages/pdp-recommendations.css?v=2026-12-09-vitrine-5",
                )}
              />
            </Head>
            <CollectionEditorial
              products={data.editorial.catalog.products}
              facets={data.editorial.catalog.facets}
              newest={data.editorial.catalog.newest}
              initial={data.editorial.initial}
              basePath="/colecao"
              page={{
                slug: data.slug,
                title: data.category.title,
                description: data.category.description,
              }}
            />
          </>
        )
        : data.category && data.giftLine
        ? (
          <>
            <Head>
              <link
                rel="stylesheet"
                href={asset(
                  "/css/pages/presenteaveis-edicao.css?v=2026-12-09-natal-3",
                )}
              />
              <link
                rel="stylesheet"
                href={asset(
                  "/css/pages/pdp-recommendations.css?v=2026-12-09-vitrine-5",
                )}
              />
            </Head>
            <GiftEdition
              line={data.giftLine}
              cover={data.giftLineCover}
              fallbackCover={asset("/presenteaveis-capa.webp")}
              whatsappHref={resolveShell(
                data.chrome.navigation,
                data.chrome.settings,
                data.chrome.categories,
              ).footer.whatsappHref}
            />
          </>
        )
        : data.category
        ? (
          <Collection
            title={data.category.title}
            image={opening}
            tile={tile}
            subnav={data.subnav}
            text={data.category.description}
            products={data.products}
            totalDocs={data.totalDocs}
            hasNextPage={data.hasNextPage}
            endpoint={`/api/esmera-collection?slug=${
              encodeURIComponent(data.slug)
            }`}
            filters={{
              visible: data.visibleFilters,
              categories: [],
              materials: data.materials,
              q: data.query.q,
              category: "",
              materialValues: resolveMaterialFilterKeys(
                data.query.materials,
                data.materials,
              ),
              availability: data.query.availability,
              sort: data.query.sort,
            }}
            pagination={{
              page: data.query.page,
              totalPages: data.totalPages,
              baseHref: data.baseHref,
            }}
          />
        )
        : (
          <section class="esv-shell esv-section">
            <h1>
              {data.seo.title === "Categoria não encontrada"
                ? "Categoria não encontrada"
                : "Coleção temporariamente indisponível"}
            </h1>
          </section>
        )}
    </StorefrontLayout>
  );
}
