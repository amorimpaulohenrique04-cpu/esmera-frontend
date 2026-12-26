import type { Handlers, PageProps } from "$fresh/server.ts";
import StorefrontLayout from "../components/esmera/StorefrontLayout.tsx";
import FavoritesPage from "../islands/FavoritesPage.tsx";
import { getPageChrome } from "../lib/payload/pageData.ts";
import { isFavoritesRecoveryEnabled } from "../lib/esmera/favoritesRecovery.ts";

interface Data {
  chrome: Awaited<ReturnType<typeof getPageChrome>>;
  canonical: string;
  recovery: boolean;
}

export const handler: Handlers<Data> = {
  async GET(req, ctx) {
    const chrome = await getPageChrome();
    const url = new URL(req.url);
    return ctx.render({
      chrome,
      canonical: `${url.origin}${url.pathname}`,
      recovery: isFavoritesRecoveryEnabled(),
    });
  },
};

export default function FavoritesRoute({ data }: PageProps<Data>) {
  return (
    <StorefrontLayout
      {...data.chrome}
      canonical={data.canonical}
      seo={{
        title: "Meus Favoritos | Esméra",
        description: "Consulte e organize as peças que você salvou na Esméra.",
        noindex: true,
      }}
    >
      <section class="esm-fp-page">
        <FavoritesPage recovery={data.recovery} />
      </section>
    </StorefrontLayout>
  );
}
