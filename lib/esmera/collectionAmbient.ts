import type { StorefrontCategory } from "../payload/navigation.ts";
import { getPayloadBaseURL } from "../payload/client.ts";
import { categoryDisplayName } from "./displayName.ts";

/**
 * Fotos de ambiente das páginas de coleção.
 *
 * Só usa fotos que a home já publica (CMS), cada uma na coleção que ela
 * mostra:
 * - Mesa & Servir, Bandejas e Vasos & Centros: a mesma foto que a home usa
 *   no painel de cada uma;
 * - Lavabo: o conjunto de lavabo (porta-sabonete, difusor e tigela);
 * - Peças: o trio de vasos;
 * - Esculturas: a escultura em quartzo rosa da home.
 * Subcategoria sem foto própria herda a da coleção-mãe. A imagem cadastrada
 * na categoria do CMS, quando existe, tem prioridade.
 */
export interface AmbientPhoto {
  url: string;
  alt: string;
  /** Ponto de foco no recorte 3:2 da abertura (`object-position`). */
  position: string;
}

const CMS = `${getPayloadBaseURL()}/api/media/variant/1200`;

const VASOS: AmbientPhoto = {
  url: `${CMS}/29ad265a-de27-425f-9fbe-d790f498b430.png`,
  alt:
    "Trio de vasos de mármore verde-escuro em formatos geométricos sobre prateleira neutra, contendo hastes de flores brancas em composição minimalista.",
  position: "50% 62%",
};

const LAVABO: AmbientPhoto = {
  url: `${CMS}/21ccbd1e-91b4-4097-9254-1f742e94b56b.png`,
  alt:
    "Conjunto de lavabo em mármore verde-escuro sobre bancada clara, com porta-sabonete líquido, difusor de varetas verdes e tigela com cristais transparentes.",
  position: "50% 72%",
};

const BANDEJA: AmbientPhoto = {
  url: `${CMS}/8ebb52d4-17d7-45f6-a282-3a8b8a55072f.png`,
  alt:
    "Bandeja retangular em mármore verde-escuro sobre bancada clara em composição minimalista com sombras suaves ao fundo.",
  position: "50% 70%",
};

const ESCULTURA: AmbientPhoto = {
  url: `${CMS}/1XklmH4Zao-LR5qDgGouXzuAeiGBT3N6e-w1600-900x1125.jpg`,
  alt: "Escultura Alma Leve.",
  position: "50% 50%",
};

export const AMBIENT_PHOTOS: Record<string, AmbientPhoto> = {
  pecas: VASOS,
  "vasos-e-centros": VASOS,
  lavabo: LAVABO,
  "mesa-e-servir": LAVABO,
  bandejas: BANDEJA,
  escultura: ESCULTURA,
};

type Node = Pick<
  StorefrontCategory,
  "id" | "slug" | "title" | "parentId" | "order"
>;

const byOrder = (a: Node, b: Node) =>
  (a.order ?? 0) - (b.order ?? 0) || a.title.localeCompare(b.title);

/** Foto da abertura: a da própria coleção ou a da coleção-mãe. */
export function ambientPhotoFor(
  categories: Node[],
  slug: string,
): AmbientPhoto | null {
  if (AMBIENT_PHOTOS[slug]) return AMBIENT_PHOTOS[slug];
  const current = categories.find((item) => item.slug === slug);
  const parent = current?.parentId
    ? categories.find((item) => String(item.id) === String(current.parentId))
    : undefined;
  return parent ? AMBIENT_PHOTOS[parent.slug] ?? null : null;
}

export interface AmbientTile {
  url: string;
  alt: string;
  label: string;
  href: string;
}

/**
 * Foto de ambiente no meio da grade: leva a uma coleção vizinha (filha ou
 * irmã) que tenha foto própria diferente da abertura. Sem candidata, nada.
 */
export function ambientTileFor(
  categories: Node[],
  slug: string,
  opening: AmbientPhoto | null,
): AmbientTile | null {
  const current = categories.find((item) => item.slug === slug);
  if (!current) return null;
  const children = categories.filter((item) =>
    String(item.parentId ?? "") === String(current.id)
  );
  const siblings = current.parentId
    ? categories.filter((item) =>
      item.slug !== slug &&
      String(item.parentId ?? "") === String(current.parentId)
    )
    : [];
  const candidate = [...children.sort(byOrder), ...siblings.sort(byOrder)].find((item) => {
    const photo = AMBIENT_PHOTOS[item.slug];
    return photo && photo.url !== opening?.url;
  });
  if (!candidate) return null;
  const photo = AMBIENT_PHOTOS[candidate.slug];
  return {
    url: photo.url,
    alt: photo.alt,
    label: categoryDisplayName(candidate.title),
    href: `/colecao/${candidate.slug}`,
  };
}
