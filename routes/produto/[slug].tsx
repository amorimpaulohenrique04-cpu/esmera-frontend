// deno-lint-ignore-file react-no-danger -- Only the local reference template and escaped CMS fields are rendered as HTML.
import type { Handlers, PageProps } from "$fresh/server.ts";
import StorefrontLayout from "../../components/esmera/StorefrontLayout.tsx";
import { getProductBySlug } from "../../lib/payload/loaders.ts";
import { getPageChrome } from "../../lib/payload/pageData.ts";
import type {
  EsmeraObject,
  PayloadMedia,
  Relationship,
  SEOModel,
} from "../../lib/payload/types.ts";
import EditorialProduct from "../../islands/EditorialProduct.tsx";
import { asset, Head } from "$fresh/runtime.ts";
import { editorialPdpView } from "../../lib/esmera/editorialPdpView.ts";
import { resolveShell } from "../../lib/esmera/shellData.ts";
import { listProducts } from "../../lib/payload/loaders.ts";
import StorefrontPageData from "../../loaders/Esmera/StorefrontPageData.ts";
import { resolvePayloadMedia } from "../../lib/payload/media.ts";
import { getPayloadBaseURL } from "../../lib/payload/client.ts";

interface Data {
  product: EsmeraObject | null;
  chrome: Awaited<ReturnType<typeof getPageChrome>>;
  seo: SEOModel;
  jsonLd: unknown[];
  related?: EsmeraObject[];
  view?: { css: string; markup: string };
}

function schemaAvailability(product: EsmeraObject): string {
  if (product.availability === "archive") {
    return "https://schema.org/OutOfStock";
  }
  if (product.availability === "made_to_order") {
    return "https://schema.org/PreOrder";
  }
  return "https://schema.org/InStock";
}

function productJsonLd(product: EsmeraObject, canonical: string): unknown[] {
  const images = Array.from(
    new Set([
      ...product.gallery.map((item) => item.url),
      product.image,
    ].filter(Boolean)),
  );
  const offer = product.priceCents !== null
    ? {
      "@type": "Offer",
      url: canonical,
      priceCurrency: "BRL",
      price: (product.priceCents / 100).toFixed(2),
      availability: schemaAvailability(product),
      itemCondition: "https://schema.org/NewCondition",
    }
    : undefined;

  return [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: product.title,
      description: product.description || product.subtitle || undefined,
      image: images,
      sku: product.code || undefined,
      material: product.material || undefined,
      offers: offer,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: new URL("/", canonical).toString(),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: product.title,
          item: canonical,
        },
      ],
    },
  ];
}

export const handler: Handlers<Data> = {
  async GET(req, ctx) {
    const [product, chrome] = await Promise.all([
      getProductBySlug(ctx.params.slug),
      getPageChrome(),
    ]);
    const url = new URL(req.url);
    const canonical = `${url.origin}${url.pathname}`;
    if (!product) {
      return ctx.render({
        product: null,
        chrome,
        seo: {
          title: "Objeto não encontrado | Esméra",
          description: "O objeto solicitado não foi encontrado.",
          noindex: true,
        },
        jsonLd: [],
      }, { status: 404 });
    }
    const [related, pageData] = await Promise.all([
      listProducts({ limit: 5 }).then(async (result) => {
        const settled = await Promise.allSettled(
          result.docs
            .filter((item) => item.id !== product.id).slice(0, 4)
            .map((item) => getProductBySlug(item.slug)),
        );
        return settled.flatMap((result) =>
          result.status === "fulfilled" && result.value ? [result.value] : []
        );
      }).catch(() => []),
      StorefrontPageData(),
    ]);
    const shell = resolveShell(
      chrome.navigation,
      chrome.settings,
      chrome.categories,
    );
    const processMedia = (pageData.home?.provenanceSteps ?? []).flatMap(
      (step) => {
        const raw = step.image;
        const wrapped = raw && typeof raw === "object" && "image" in raw
          ? raw
          : null;
        const media = resolvePayloadMedia(
          wrapped ? wrapped.image : raw as Relationship<PayloadMedia>,
          getPayloadBaseURL(),
        );
        return media
          ? [{ url: media.url, alt: step.alt || media.alt || step.title || "" }]
          : [];
      },
    );
    const view = await editorialPdpView({
      product,
      related,
      shell,
      canonical: product.seo.canonical || canonical,
      jsonLd: productJsonLd(product, canonical),
      processMedia,
    });
    return ctx.render({
      product,
      chrome,
      related,
      view,
      seo: {
        ...product.seo,
        title: product.seo.title || product.title,
        canonical: product.seo.canonical || canonical,
      },
      jsonLd: productJsonLd(product, canonical),
    });
  },
};

export default function ProductRoute({ data }: PageProps<Data>) {
  return (
    <StorefrontLayout
      {...data.chrome}
      seo={data.seo}
      ogType="product"
      jsonLd={data.jsonLd}
    >
      {data.product
        ? (
          <div class="esm-editorial">
            <Head>
              <link
                rel="stylesheet"
                href={asset(
                  "/css/components/collection-product-card.css?v=2026-12-09-pdp-card-1",
                )}
              />
              {/* Supplied template CSS is scoped to the PDP, outside the shared shell. */}
              {/* deno-lint-ignore react-no-danger -- CSS from the local reference only. */}
              <style
                dangerouslySetInnerHTML={{ __html: data.view?.css || "" }}
              />
              <link
                rel="stylesheet"
                href={asset(
                  "/css/pages/pdp.css?v=2026-12-09-pdp-topo-7",
                )}
              />
              <link
                rel="stylesheet"
                href={asset(
                  "/css/pages/pdp-recommendations.css?v=2026-12-09-pdp-topo-7",
                )}
              />
            </Head>
            <EditorialProduct
              product={data.product}
              related={data.related || []}
              markup={data.view?.markup || ""}
            />
          </div>
        )
        : (
          <section class="esv-shell esv-section">
            <h1>Objeto não encontrado</h1>
          </section>
        )}
    </StorefrontLayout>
  );
}
