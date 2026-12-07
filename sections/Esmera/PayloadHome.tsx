import StorefrontLayout from "../../components/esmera/StorefrontLayout.tsx";
import StorefrontPageData from "../../loaders/Esmera/StorefrontPageData.ts";
import { resolveHome } from "../../lib/esmera/resolveHome.ts";
import { toSEO } from "../../lib/payload/adapters.ts";
import GiftInvitation from "./GiftInvitation.tsx";
import Hero from "./Hero.tsx";
import Manifesto from "./Manifesto.tsx";
import Matter from "./Matter.tsx";
import MatterInterlude from "./MatterInterlude.tsx";
import PrivateInvitation from "./PrivateInvitation.tsx";
import Provenance from "./Provenance.tsx";
import SelectedObjects from "./SelectedObjects.tsx";
import HomeArrivals from "../../components/esmera/HomeArrivals.tsx";
import HomeSignature from "../../components/esmera/HomeSignature.tsx";
import type { DirectoryItem } from "../../islands/HomeDirectory.tsx";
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

export const loader = async () => {
  const [data, arrivals] = await Promise.all([
    StorefrontPageData(),
    loadArrivals(),
  ]);
  return { data, arrivals };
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
  { data, arrivals = [] }: { data: Data; arrivals?: StorefrontProductV2[] },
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

  // Índice: categorias de primeiro nível com foto própria no CMS.
  const directoryExtras: DirectoryItem[] = data.categories
    .filter((category) =>
      !category.parentId && category.showInMenu && category.image?.url &&
      !category.external
    )
    .map((category) => ({
      label: category.label || category.title,
      href: category.href,
      image: category.image!.url,
      alt: category.image!.alt || "",
    }));

  return (
    <StorefrontLayout
      navigation={data.navigation}
      settings={settings}
      categories={data.categories}
      seo={seoWithSocial}
      canonical={homeURL}
      jsonLd={jsonLd}
      headerVariant={resolved.hero ? "transparent" : "solid"}
    >
      {resolved.hero && (
        <Hero
          {...resolved.hero}
          kicker="Esculpida na essência"
          meta="Objetos, vasos, bandejas e esculturas em pedra natural brasileira."
        />
      )}
      {resolved.selectedObjects && (
        <SelectedObjects {...resolved.selectedObjects} />
      )}
      {resolved.manifesto && <Manifesto {...resolved.manifesto} />}
      <HomeArrivals products={freshArrivals} />
      {resolved.matter && (
        <Matter {...resolved.matter} extraItems={directoryExtras} />
      )}
      {resolved.signature?.map((slide, index) => (
        <HomeSignature
          key={`${slide.product?.id ?? "signature"}-${index}`}
          instanceKey={`${slide.product?.id ?? "signature"}-${index}`}
          {...slide}
        />
      ))}
      {resolved.matterInterlude && (
        <MatterInterlude {...resolved.matterInterlude} />
      )}
      <GiftInvitation />
      {resolved.provenance && <Provenance {...resolved.provenance} />}
      {resolved.privateInvitation && (
        <PrivateInvitation {...resolved.privateInvitation} />
      )}
    </StorefrontLayout>
  );
}
