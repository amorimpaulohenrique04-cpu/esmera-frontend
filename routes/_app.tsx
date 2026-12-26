import { asset, Head } from "$fresh/runtime.ts";
import { defineApp } from "$fresh/server.ts";
import { getPayloadBaseURL } from "../lib/payload/client.ts";
import Theme from "../sections/Theme/Theme.tsx";
import { Context } from "@deco/deco";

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
  // Folhas em static/css/ (redesign, Fase 0). A ordem dos <link> abaixo é a
  // cascata; troque a revisão quando o CSS mudar para furar o cache da CDN.
  const styleRevision = "2026-12-26-publicacao-7";
  const css = (path: string) => asset(`/css/${path}?v=${styleRevision}`);
  const pathname = ctx.url.pathname;
  const isHome = pathname === "/";
  const isCatalog = pathname === "/colecao" || pathname.startsWith("/colecao/");
  const isAbout = pathname === "/sobre" || pathname === "/pagina/a-esmera";
  const isFavorites = pathname === "/favoritos";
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
          rel="preload"
          as="font"
          type="font/woff2"
          crossorigin=""
          href="https://cdn.jsdelivr.net/fontsource/fonts/plus-jakarta-sans@5.2.8/latin-300-normal.woff2"
        />
        <link
          rel="preconnect"
          href={getPayloadBaseURL()}
          crossorigin=""
        />
        <link rel="stylesheet" href={css("tokens.css")} />
        <link rel="stylesheet" href={css("base.css")} />
        <link
          rel="preload"
          as="style"
          href={css("components/product-modal.css")}
        />
        <meta
          name="esmera-product-modal-css"
          content={css("components/product-modal.css")}
        />

        {isHome && <link rel="stylesheet" href={css("pages/home.css")} />}
        {isCatalog && <link rel="stylesheet" href={css("pages/colecao.css")} />}
        {isCatalog && (
          <link
            rel="stylesheet"
            href={css("components/collection-product-card.css")}
          />
        )}

        <link rel="stylesheet" href={css("shell.css")} />
        {hasProductCards && (
          <link rel="stylesheet" href={css("components/product-card.css")} />
        )}
        <script
          type="speculationrules"
          // deno-lint-ignore react-no-danger -- constante fixa, sem dado externo
          dangerouslySetInnerHTML={{ __html: SPECULATION_RULES }}
        />
        {hasProductCards && (
          <script
            defer
            src={asset(`/esmera-card-image-health.js?v=${styleRevision}`)}
          />
        )}
        <link
          rel="stylesheet"
          href={css("components/frame-personalization.css")}
        />
        <link rel="stylesheet" href={css("motion.css")} />
        {isAbout && <link rel="stylesheet" href={css("pages/a-esmera.css")} />}
        {isFavorites && (
          <link rel="stylesheet" href={css("pages/favoritos.css")} />
        )}
        <link rel="stylesheet" href={css("footer.css")} />
        <link rel="stylesheet" href={css("mobile.css")} />
        <link rel="stylesheet" href={css("components/esm-drawers.css")} />
        <link rel="stylesheet" href={css("components/esm-favorites.css")} />
        <link rel="stylesheet" href={css("components/esm-controls.css")} />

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
        <meta name="theme-color" content="#F4F1EA" />
      </Head>

      <ctx.Component />
    </>
  );
});
