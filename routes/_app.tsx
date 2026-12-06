import { asset, Head } from "$fresh/runtime.ts";
import { defineApp } from "$fresh/server.ts";
import Theme from "../sections/Theme/Theme.tsx";
import { Context } from "@deco/deco";
import { isGiftLinePath } from "../lib/esmera/giftLine.ts";

// Só coleções: os cards de produto abrem popup, que já antecipa os próprios dados.
const SPECULATION_RULES = JSON.stringify({
  prefetch: [{
    where: {
      or: [{ href_matches: "/colecao" }, { href_matches: "/colecao/*" }],
    },
    eagerness: "moderate",
  }],
});

export default defineApp(async (_req, ctx) => {
  const revision = await Context.active().release?.revision();
  // Preserve the stable storefront token for unchanged CSS contracts and bump
  // only the layers that own new visual behavior.
  const storefrontStyleRevision = "2026-11-09-product-description-v38";
  const productCardStyleRevision = "original-fallback-v6-20261008";
  const collectionPaginationStyleRevision =
    "explicit-page-navigation-v2-20261008";
  const framePersonalizationStyleRevision = "2026-10-07-frame-v2";
  const aboutStyleRevision = "2026-09-23-privacy-editorial-v2";
  const homeStyleRevision = "2026-09-23-motion-handoff-v38";
  const footerStyleRevision = "2026-08-15-footer-whatsapp-form-v3";
  const homeArtDirectionRevision = "2026-10-07-home-card-ownership-v5";
  const homeLengthRevision =
    "2026-09-23-home-length-refinement-v5-tablet-section6";
  const mobileRecoveryRevision = "2026-09-23-mobile-recovery-v5";
  const shellCroRevision = "2026-09-23-shell-cro-v2";
  const giftLineStyleRevision = "2026-11-09-gift-line-v2";
  const giftPopupStyleRevision = "2026-11-09-gift-popup-v1";
  const pathname = ctx.url.pathname;
  const isHome = pathname === "/";
  const isCatalog = pathname === "/colecao" || pathname.startsWith("/colecao/");
  const isAbout = pathname === "/sobre" || pathname === "/pagina/a-esmera";
  const isFavorites = pathname === "/favoritos";
  const isGiftLine = isGiftLinePath(pathname);
  const hasProductCards = isHome || isCatalog || isFavorites;
  return (
    <>
      <Theme colorScheme="any" />

      <Head>
        <link
          href={asset(`/styles.css?revision=${revision}`)}
          rel="stylesheet"
        />

        <link
          rel="preconnect"
          href="https://cdn.jsdelivr.net"
          crossorigin=""
        />
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          crossorigin=""
          href="https://cdn.jsdelivr.net/fontsource/fonts/inter@5.3.0/latin-300-normal.woff2"
        />
        <link
          rel="preconnect"
          href="https://esmeracms-green.vercel.app"
          crossorigin=""
        />
        <link rel="stylesheet" href={asset("/css/tokens.css")} />
        <link
          rel="stylesheet"
          href={asset(`/esmera-master.css?v=${storefrontStyleRevision}`)}
        />
        <link rel="stylesheet" href={asset("/esmera-finish.css")} />
        <link
          rel="stylesheet"
          href={asset("/esmera-commerce-refine.css")}
        />
        <link
          rel="preload"
          as="style"
          href={asset(
            `/esmera-product-modal.css?v=${storefrontStyleRevision}`,
          )}
        />
        <meta
          name="esmera-product-modal-css"
          content={asset(
            `/esmera-product-modal.css?v=${storefrontStyleRevision}`,
          )}
        />

        {isHome && (
          <>
            <link
              rel="stylesheet"
              href={asset(
                `/esmera-matter-interaction.css?v=${homeStyleRevision}`,
              )}
            />
            <link
              rel="stylesheet"
              href={asset(
                `/esmera-home-art-direction-v2.css?v=${homeArtDirectionRevision}`,
              )}
            />
            <link
              rel="stylesheet"
              href={asset(
                `/esmera-home-length-refinement-v3.css?v=${homeLengthRevision}`,
              )}
            />
          </>
        )}
        {isCatalog && (
          <>
            <link
              rel="stylesheet"
              href={asset(
                `/esmera-catalog-v2.css?v=${storefrontStyleRevision}`,
              )}
            />
            <link
              rel="stylesheet"
              href={asset(
                `/esmera-collection-filter-v3.css?v=${storefrontStyleRevision}`,
              )}
            />
            <link
              rel="stylesheet"
              href={asset(
                `/esmera-collection-pagination.css?v=${collectionPaginationStyleRevision}`,
              )}
            />
          </>
        )}

        <link
          rel="stylesheet"
          href={asset(`/esmera-header.css?v=${storefrontStyleRevision}`)}
        />
        <link
          rel="stylesheet"
          href={asset(`/esmera-shell-cro-v1.css?v=${shellCroRevision}`)}
        />
        {hasProductCards && (
          <link
            rel="stylesheet"
            href={asset(
              `/esmera-product-card.css?v=${productCardStyleRevision}`,
            )}
          />
        )}
        <script
          type="speculationrules"
          // deno-lint-ignore react-no-danger -- constante fixa, sem dado externo
          dangerouslySetInnerHTML={{ __html: SPECULATION_RULES }}
        />
        {hasProductCards && (
          <script
            defer
            src={asset(
              `/esmera-card-image-health.js?v=${productCardStyleRevision}`,
            )}
          />
        )}
        <link
          rel="stylesheet"
          href={asset(
            `/esmera-frame-personalization.css?v=${framePersonalizationStyleRevision}`,
          )}
        />
        <link
          rel="stylesheet"
          href={asset(`/esmera-motion-v2.css?v=${homeStyleRevision}`)}
        />
        <link
          rel="stylesheet"
          href={asset("/esmera-accessibility-p1-v1.css")}
        />
        {isAbout && (
          <link
            rel="stylesheet"
            href={asset(`/esmera-about-page.css?v=${aboutStyleRevision}`)}
          />
        )}
        <link
          rel="stylesheet"
          href={asset(`/esmera-footer.css?v=${footerStyleRevision}`)}
        />
        <link
          rel="stylesheet"
          href={asset(
            `/esmera-mobile-recovery-v4.css?v=${mobileRecoveryRevision}`,
          )}
        />
        {isGiftLine && (
          <link
            rel="stylesheet"
            href={asset(
              `/esmera-gift-line.css?v=${giftLineStyleRevision}`,
            )}
          />
        )}
        <link
          rel="stylesheet"
          href={asset(`/esmera-gift-popup.css?v=${giftPopupStyleRevision}`)}
        />

        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <link rel="manifest" href={asset("/site.webmanifest")} />
        <link
          rel="icon"
          type="image/svg+xml"
          sizes="any"
          href={asset("/favicon-esmera.svg?v=20260822")}
        />
        <link rel="apple-touch-icon" href={asset("/apple-touch-icon.png")} />
        <meta name="theme-color" content="#111210" />
      </Head>

      <ctx.Component />
    </>
  );
});
