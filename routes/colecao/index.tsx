import type { Handlers, PageProps } from "$fresh/server.ts";
import { asset, Head } from "$fresh/runtime.ts";
import StorefrontLayout from "../../components/esmera/StorefrontLayout.tsx";
import type { StorefrontProductV2 } from "../../lib/esmera/storefront.ts";
import { loadEditorialCatalog } from "../../lib/esmera/collectionCatalog.ts";
import { toSEO } from "../../lib/payload/adapters.ts";
import { getPageChrome } from "../../lib/payload/pageData.ts";
import type { SEOModel } from "../../lib/payload/types.ts";
import { pageTitle } from "../../lib/esmera/displayName.ts";
import {
  type CollectionFacet,
  type CollectionState,
  hasRefinements,
  stateFromParams,
} from "../../lib/esmera/collectionEditorial.ts";
import CollectionEditorial from "../../islands/CollectionEditorial.tsx";

interface Data {
  products: StorefrontProductV2[];
  facets: CollectionFacet[];
  newest: string[];
  initial: CollectionState;
  chrome: Awaited<ReturnType<typeof getPageChrome>>;
  seo: SEOModel;
}

export const handler: Handlers<Data> = {
  async GET(req, ctx) {
    const url = new URL(req.url);
    const [chrome, editorial] = await Promise.all([
      getPageChrome(),
      loadEditorialCatalog(),
    ]);
    const catalog = editorial.first.catalog;
    const facets = editorial.facets;
    const initial = stateFromParams(url.searchParams, facets);
    const seo = toSEO(
      catalog.seo
        ? {
          title: catalog.seo.title,
          description: catalog.seo.description,
          canonical: catalog.seo.canonical,
          noindex: catalog.seo.noIndex,
          socialImage: catalog.seo.socialImage,
        }
        : null,
      chrome.settings,
    );
    if (!catalog.seo?.title) {
      seo.title = pageTitle(catalog.title || "Todas as peças");
    }

    return ctx.render({
      products: editorial.products,
      facets,
      newest: editorial.newest,
      initial,
      chrome,
      seo: {
        ...seo,
        canonical: seo.canonical || `${url.origin}${url.pathname}`,
        noindex: seo.noindex || hasRefinements(initial),
      },
    });
  },
};

export default function CollectionRoute({ data }: PageProps<Data>) {
  return (
    <StorefrontLayout {...data.chrome} seo={data.seo}>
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
        products={data.products}
        facets={data.facets}
        newest={data.newest}
        initial={data.initial}
        basePath="/colecao"
      />
    </StorefrontLayout>
  );
}
