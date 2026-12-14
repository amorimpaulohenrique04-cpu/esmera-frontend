import StorefrontLayout from "../../components/esmera/StorefrontLayout.tsx";
import StorefrontPageData from "../../loaders/Esmera/StorefrontPageData.ts";
import { resolveHome } from "../../lib/esmera/resolveHome.ts";
import { toSEO } from "../../lib/payload/adapters.ts";
import Hero from "./Hero.tsx";
import PrivateInvitation from "./PrivateInvitation.tsx";
import SelectedObjects from "./SelectedObjects.tsx";
import HomeAmbients from "../../components/esmera/HomeAmbients.tsx";
import HomeOrigin from "../../components/esmera/HomeOrigin.tsx";
import HomeSignature from "../../components/esmera/HomeSignature.tsx";
import HomeDirectory from "../../islands/HomeDirectory.tsx";
import HomeAssurances from "../../components/esmera/HomeAssurances.tsx";
import { type HomeStone, loadHomeStones } from "../../lib/esmera/homeStones.ts";
import {
  type AmbientPools,
  buildHomeAmbients,
  loadAmbientPools,
} from "../../lib/esmera/homeAmbients.ts";
import { listProducts } from "../../lib/payload/loaders.ts";
import type { StorefrontProductV2 } from "../../lib/esmera/storefront.ts";

/** Peças mais recentes para a faixa "Recém-chegadas"; falha não derruba a home. */
async function loadArrivals(): Promise<StorefrontProductV2[]> {
  try {
    const { docs } = await listProducts({ limit: 12, sort: "newest" });
    return docs.filter((item) => Boolean(item.image?.url));
  } catch {
    return [];
  }
}

/** Coleções por pedra para o índice; falha não derruba a home. */
async function loadStones(
  categories: Awaited<ReturnType<typeof StorefrontPageData>>["categories"],
): Promise<HomeStone[]> {
  try {
    return await loadHomeStones(categories);
  } catch {
    return [];
  }
}

export const loader = async () => {
  const [data, arrivals, ambientPools] = await Promise.all([
    StorefrontPageData(),
    loadArrivals(),
    loadAmbientPools().catch((): AmbientPools => ({})),
  ]);
  const stones = await loadStones(data.categories);
  return { data, arrivals, stones, ambientPools };
};
type Data = Awaited<ReturnType<typeof StorefrontPageData>>;

function homeCanonical(frontendURL?: string | null): string {
  if (!frontendURL) return "/";
  try {
    return new URL("/", frontendURL).toString();
  } catch {
    return "/";
  }
}

function absoluteAsset(
  path: string,
  frontendURL?: string | null,
): string | undefined {
  if (!frontendURL) return undefined;
  try {
    return new URL(path, frontendURL).toString();
  } catch {
    return undefined;
  }
}

export default function PayloadHome(
  { data, arrivals = [], stones = [], ambientPools = {} }: {
    data: Data;
    arrivals?: StorefrontProductV2[];
    stones?: HomeStone[];
    ambientPools?: AmbientPools;
  },
) {
  const settings = data.siteSettings;
  const home = data.home;
  const seo = toSEO(home?.seo, settings);
  const resolved = resolveHome({
    home,
    navigation: data.navigation,
    siteSettings: settings,
    categories: data.categories,
  });

  const homeURL = homeCanonical(settings?.frontendURL);
  const siteName = settings?.siteName?.trim() || "ESMÉRA";

  // 4.2 — a representative og:image. The CMS social image wins; when it is
  // unset, fall back to the current hero image instead of shipping no image.
  const heroImage = resolved.hero?.slides?.[0]?.desktopImage;
  const seoWithSocial = seo.image || !heroImage
    ? seo
    : { ...seo, image: heroImage };

  // 4.3 — minimal Organization + WebSite structured data for the home.
  const logo = absoluteAsset(
    "/android-chrome-512x512.png",
    settings?.frontendURL,
  );
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: siteName,
      url: homeURL,
      ...(logo ? { logo } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: siteName,
      url: homeURL,
    },
  ];

  // Faixa de recém-chegadas sem repetir as peças da seleção.
  const selectedIds = new Set(
    (resolved.selectedObjects?.products ?? []).map((item) => item.id),
  );
  const freshArrivals = arrivals.filter((item) => !selectedIds.has(item.id));

  // Vitrine por ambiente sem repetir a seleção nem a peça em destaque.
  const ambients = buildHomeAmbients(ambientPools, [
    ...selectedIds,
    ...(resolved.signature ?? []).flatMap((slide) =>
      slide.product?.id ? [slide.product.id] : []
    ),
  ]);

  return (
    <StorefrontLayout
      navigation={data.navigation}
      settings={settings}
      categories={data.categories}
      seo={seoWithSocial}
      canonical={homeURL}
      jsonLd={jsonLd}
      headerVariant="solid"
    >
      {resolved.hero && (
        <Hero
          {...resolved.hero}
          kicker="Esculpida na essência"
          meta="Objetos, vasos, bandejas e esculturas em pedra natural brasileira."
        />
      )}
      {resolved.selectedObjects && (
        <SelectedObjects
          {...resolved.selectedObjects}
          arrivals={freshArrivals}
        />
      )}
      <HomeAssurances />
      {stones.length > 0 && (
        <section
          id="territory"
          class="esh-directory-section"
          aria-labelledby="esh-directory-title"
        >
          <div class="esv-shell">
            <HomeDirectory
              eyebrow="Coleções"
              title="Cada pedra, uma coleção."
              items={stones.map((stone) => ({
                label: stone.label,
                href: stone.href,
                image: stone.image,
                alt: stone.alt,
                meta: `${stone.count} ${stone.count === 1 ? "peça" : "peças"}`,
              }))}
            />
          </div>
        </section>
      )}
      {
        /* Pausa editorial entre as duas vitrines: a página alterna catálogo
          e revista em vez de empilhar três blocos de catálogo seguidos. */
      }
      <HomeOrigin
        interlude={resolved.matterInterlude}
        provenance={resolved.provenance}
      />
      <HomeAmbients ambients={ambients} />
      {resolved.signature?.map((slide, index) => (
        <HomeSignature
          key={`${slide.product?.id ?? "signature"}-${index}`}
          instanceKey={`${slide.product?.id ?? "signature"}-${index}`}
          {...slide}
        />
      ))}
      {/* Sob medida: cartão de ateliê centralizado, antes do rodapé. */}
      {resolved.privateInvitation && (
        <PrivateInvitation {...resolved.privateInvitation} inPair />
      )}
    </StorefrontLayout>
  );
}
