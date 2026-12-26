import { listProductsByCategory } from "../payload/loaders.ts";
import type { StorefrontProductV2 } from "./storefront.ts";

/**
 * Vitrine "Para cada ambiente" da home. Cada aba lê categorias reais do
 * catálogo, na ordem: a primeira dá o link "ver a coleção"; as seguintes
 * só completam a aba quando a primeira tem menos de quatro peças.
 */
export const HOME_AMBIENTS = [
  {
    id: "mesa-posta",
    label: "Mesa Posta",
    slugs: ["mesa-e-servir", "bandejas"],
  },
  {
    id: "living",
    label: "Living",
    slugs: ["objetos-de-design", "vasos-e-centros"],
  },
  { id: "presenteaveis", label: "Presenteáveis", slugs: ["presenteaveis"] },
  // Lavabo por último: a abertura e os destaques já mostram o lavabo.
  { id: "lavabo", label: "Lavabo", slugs: ["lavabo"] },
] as const;

export const AMBIENT_SIZE = 4;

export interface HomeAmbient {
  id: string;
  label: string;
  href: string;
  items: StorefrontProductV2[];
}

export type AmbientPools = Record<string, StorefrontProductV2[]>;

/** Peças com foto de cada categoria usada pelas abas; falha vira lista vazia. */
export async function loadAmbientPools(limit = 12): Promise<AmbientPools> {
  const slugs = [...new Set(HOME_AMBIENTS.flatMap((item) => item.slugs))];
  const entries = await Promise.all(slugs.map(async (slug) => {
    try {
      const { docs } = await listProductsByCategory(slug, { limit });
      return [
        slug,
        (docs as StorefrontProductV2[]).filter((item) =>
          Boolean(item.id && item.slug && item.image?.url)
        ),
      ] as const;
    } catch {
      return [slug, [] as StorefrontProductV2[]] as const;
    }
  }));
  return Object.fromEntries(entries);
}

/**
 * Monta as abas sem repetir peças já mostradas acima na home (`exclude`).
 * Aba sem quatro peças não aparece: a grade nunca fica com buraco.
 */
export function buildHomeAmbients(
  pools: AmbientPools,
  exclude: Iterable<string> = [],
): HomeAmbient[] {
  const skip = new Set(exclude);
  return HOME_AMBIENTS.flatMap((ambient) => {
    const seen = new Set<string>();
    const items: StorefrontProductV2[] = [];
    for (const slug of ambient.slugs) {
      for (const item of pools[slug] ?? []) {
        if (items.length >= AMBIENT_SIZE) break;
        if (skip.has(item.id) || seen.has(item.id)) continue;
        seen.add(item.id);
        items.push(item);
      }
    }
    if (items.length < AMBIENT_SIZE) return [];
    return [{
      id: ambient.id,
      label: ambient.label,
      href: `/colecao/${ambient.slugs[0]}`,
      items,
    }];
  });
}
