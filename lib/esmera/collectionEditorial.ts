/**
 * Página de coleção editorial: pedras, categorias, filtros e ordem.
 *
 * Tudo vem do catálogo real (categorias "colecao-*" são as pedras). Os textos
 * do topo de cada pedra são os do modelo aprovado; pedra sem texto no modelo
 * mostra só o nome, nada é inventado.
 */
import type { StorefrontProductV2 } from "./storefront.ts";
import { categoryDisplayName } from "./displayName.ts";

export interface CollectionFacet {
  value: string;
  label: string;
  count: number;
}

export interface StoneOption {
  slug: string;
  label: string;
  swatch: string;
}

export interface HeroCopy {
  eyebrow: string;
  title: string;
  desc: string;
}

export const ALL = "todas";

export const DEFAULT_HERO: HeroCopy = {
  eyebrow: "Curadoria em pedra natural",
  title: "Objetos de presença singular.",
  desc:
    "Esculpidas uma a uma a partir de blocos brutos brasileiros, cada peça preserva a geologia irrepetível da rocha — unindo peso mineral, proporção arquitetônica e acabamento acetinado à mão.",
};

/** Textos do modelo, pela palavra que identifica a pedra no slug. */
const STONE_COPY: Array<{ match: RegExp; swatch: string; copy?: HeroCopy }> = [
  {
    match: /esmeralda/,
    swatch: "esmeralda",
    copy: {
      eyebrow: "Coleção mineral · Rocha de Esmeralda",
      title: "Rocha de Esmeralda.",
      desc:
        "Matéria profunda de tonalidade verde-floresta com veios cristalinos. Talhada manualmente para revelar a força silenciosa da jazida em peças de longa permanência.",
    },
  },
  {
    match: /bege/,
    swatch: "bege",
    copy: {
      eyebrow: "Coleção mineral · Bege Bahia",
      title: "Bege Bahia.",
      desc:
        "Travertino brasileiro de calor suave e porosidade natural. Traz luminosidade orgânica para lavabos, mesas postas e espaços de contemplação.",
    },
  },
  {
    match: /serpentin/,
    swatch: "serpentinita",
    copy: {
      eyebrow: "Coleção mineral · Serpentinita",
      title: "Serpentinita.",
      desc:
        "Pedra escultural de contraste marcante entre o verde denso e linhas claras. Ideal para conjuntos arquitetônicos e composições de lavabo.",
    },
  },
  {
    match: /quartzo/,
    swatch: "quartzo",
    copy: {
      eyebrow: "Coleção mineral · Quartzo Tricolor",
      title: "Quartzo Tricolor.",
      desc:
        "Camadas naturais de areia, âmbar e cinza mineral em transição suave. Cada corte produz um desenho singular impossível de repetir.",
    },
  },
  // Antes de /dolomita/: a laranja não leva o texto da amarela.
  { match: /dolomita-laranja/, swatch: "dolomita-laranja" },
  {
    match: /dolomita/,
    swatch: "dolomita",
    copy: {
      eyebrow: "Coleção mineral · Dolomita Amarela",
      title: "Dolomita Amarela.",
      desc:
        "Luminosidade dourada de origem sedimentar rara, trabalhada em volumes puros e toque fosco aveludado.",
    },
  },
  {
    match: /acrilico/,
    swatch: "acrilico",
    copy: {
      eyebrow: "Série poética · Personalizável",
      title: "Acrílico & Esmeralda Bruta.",
      desc:
        "Fragmentos autênticos de esmeralda encapsulados em acrílico cristal de alta transparência — com opções de frase pronta ou gravação personalizada.",
    },
  },
  { match: /jade/, swatch: "jadeita" },
  { match: /fuch|fusch/, swatch: "fuschita" },
];

/** Categorias de topo, na ordem do modelo. */
export const CATEGORY_TABS = ["escultura", "pecas", "presenteaveis", "kits"];

/** Linhas de Peças (o filtro "Linha" da gaveta). */
export const LINE_SLUGS = [
  "lavabo",
  "objetos-de-design",
  "objetos-e-atmosfera",
];

export const PRICE_RANGES = [
  { value: "0-600", label: "Até R$ 600", min: 0, max: 600 },
  { value: "600-1500", label: "De R$ 600 a R$ 1.500", min: 600, max: 1500 },
  { value: "1500-", label: "Acima de R$ 1.500", min: 1500, max: Infinity },
] as const;

export type SortKey = "curadoria" | "preco-asc" | "preco-desc" | "novidades";

export interface CollectionState {
  stone: string;
  category: string;
  lines: string[];
  price: string;
  customizable: boolean;
  sort: SortKey;
}

export const EMPTY_STATE: CollectionState = {
  stone: ALL,
  category: ALL,
  lines: [],
  price: "all",
  customizable: false,
  sort: "curadoria",
};

const isStoneSlug = (slug: string) =>
  slug.startsWith("colecao-") && slug !== "colecoes";

export function displayLabel(label: string): string {
  return categoryDisplayName(label);
}

/** Classe da amostra de cor de uma pedra; pedras sem cor própria usam "outras". */
export function stoneSwatch(slug: string): string {
  return STONE_COPY.find((item) => item.match.test(slug))?.swatch ?? "outras";
}

/** Pedras do catálogo, das mais presentes às menos; "Outras" fica por último. */
export function stoneOptions(facets: CollectionFacet[]): StoneOption[] {
  const stones = facets.filter((facet) => isStoneSlug(facet.value));
  stones.sort((a, b) => {
    const aOther = /outras/.test(a.value) ? 1 : 0;
    const bOther = /outras/.test(b.value) ? 1 : 0;
    return aOther - bOther || b.count - a.count;
  });
  return stones.map((facet) => ({
    slug: facet.value,
    label: displayLabel(facet.label),
    swatch: STONE_COPY.find((item) => item.match.test(facet.value))?.swatch ??
      "outras",
  }));
}

export function heroFor(
  stone: StoneOption | undefined,
  /** Texto da categoria no CMS, para pedra sem texto no modelo. */
  fallbackDesc = "",
): HeroCopy {
  if (!stone) return DEFAULT_HERO;
  const copy = STONE_COPY.find((item) => item.match.test(stone.slug))?.copy;
  return copy ?? {
    eyebrow: `Coleção mineral · ${stone.label}`,
    title: `${stone.label}.`,
    desc: fallbackDesc,
  };
}

export function facetOptions(
  facets: CollectionFacet[],
  slugs: string[],
): CollectionFacet[] {
  return slugs.flatMap((slug) => {
    const facet = facets.find((item) => item.value === slug);
    return facet ? [{ ...facet, label: displayLabel(facet.label) }] : [];
  });
}

const categorySlugs = (product: StorefrontProductV2) =>
  (product.categories ?? []).map((category) => category.slug);

export const priceOf = (product: StorefrontProductV2): number | null => {
  const cents = product.pricing?.priceCents ?? product.price ?? null;
  return product.pricing?.mode === "inquiry" || cents === null
    ? null
    : cents / 100;
};

/** Mesmo critério do quadro personalizável da ficha: o nome diz "quadro". */
export function isCustomizable(product: StorefrontProductV2): boolean {
  const text = [
    product.title,
    product.slug,
    product.subtitle,
    product.pieceType,
  ]
    .filter(Boolean).join(" ").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  return /\bquadros?\b|\bquadrinhos?\b/.test(text);
}

export function filterProducts(
  products: StorefrontProductV2[],
  state: CollectionState,
  newestRank: Map<string, number> = new Map(),
): StorefrontProductV2[] {
  const range = PRICE_RANGES.find((item) => item.value === state.price);
  const list = products.filter((product) => {
    const slugs = categorySlugs(product);
    if (state.stone !== ALL && !slugs.includes(state.stone)) return false;
    if (state.category !== ALL && !slugs.includes(state.category)) return false;
    if (
      state.lines.length && !state.lines.some((line) => slugs.includes(line))
    ) return false;
    if (state.customizable && !isCustomizable(product)) return false;
    if (range) {
      const price = priceOf(product);
      if (price === null || price < range.min || price > range.max) {
        return false;
      }
    }
    return true;
  });
  const price = (product: StorefrontProductV2, missing: number) =>
    priceOf(product) ?? missing;
  if (state.sort === "preco-asc") {
    return list.sort((a, b) => price(a, Infinity) - price(b, Infinity));
  }
  if (state.sort === "preco-desc") {
    return list.sort((a, b) => price(b, -Infinity) - price(a, -Infinity));
  }
  if (state.sort === "novidades") {
    const rank = (product: StorefrontProductV2) =>
      newestRank.get(product.id) ?? Number.MAX_SAFE_INTEGER;
    return list.sort((a, b) => rank(a) - rank(b));
  }
  return list;
}

/** Filtros que cabem na gaveta (o contador do botão "Filtros"). */
export function drawerCount(state: CollectionState): number {
  return state.lines.length + (state.price !== "all" ? 1 : 0) +
    (state.customizable ? 1 : 0);
}

export function hasRefinements(state: CollectionState): boolean {
  return state.stone !== ALL || state.category !== ALL ||
    drawerCount(state) > 0;
}

const SORTS: SortKey[] = ["curadoria", "preco-asc", "preco-desc", "novidades"];

/** Estado inicial a partir do endereço (links antigos com ?category= valem). */
export function stateFromParams(
  params: URLSearchParams,
  facets: CollectionFacet[],
): CollectionState {
  const known = new Set(facets.map((facet) => facet.value));
  const pick = (value: string | null) =>
    value && known.has(value) ? value : null;
  const legacy = pick(params.get("category"));
  const legacyLine = legacy && LINE_SLUGS.includes(legacy) ? legacy : null;
  const stone = pick(params.get("pedra")) ??
    (legacy && isStoneSlug(legacy) ? legacy : null);
  // Categoria: as abas e também subcategorias reais (Bandejas, Difusores…).
  const category = pick(params.get("categoria")) ??
    (legacy && !isStoneSlug(legacy) && !legacyLine ? legacy : null);
  const sort = params.get("ordem") as SortKey | null;
  return {
    ...EMPTY_STATE,
    stone: stone && isStoneSlug(stone) ? stone : ALL,
    category: category && !isStoneSlug(category) ? category : ALL,
    lines: [
      ...(legacyLine ? [legacyLine] : []),
      ...(params.get("linha")?.split(",") ?? []).filter((slug) =>
        LINE_SLUGS.includes(slug) && known.has(slug)
      ),
    ],
    sort: sort && SORTS.includes(sort) ? sort : "curadoria",
  };
}

/**
 * Página /colecao/[slug]: a categoria do endereço já vem filtrada (pedra,
 * categoria, linha ou subcategoria). Os parâmetros completam o resto.
 */
export function stateForSlug(
  slug: string,
  params: URLSearchParams,
  facets: CollectionFacet[],
): CollectionState | null {
  if (!facets.some((facet) => facet.value === slug)) return null;
  const state = stateFromParams(params, facets);
  if (isStoneSlug(slug)) return { ...state, stone: slug };
  if (LINE_SLUGS.includes(slug)) {
    return state.lines.includes(slug)
      ? state
      : { ...state, lines: [slug, ...state.lines] };
  }
  return { ...state, category: slug };
}

export function facetLabel(facets: CollectionFacet[], slug: string): string {
  const facet = facets.find((item) => item.value === slug);
  return facet ? displayLabel(facet.label) : slug;
}

export function paramsFromState(state: CollectionState): string {
  const params = new URLSearchParams();
  if (state.stone !== ALL) params.set("pedra", state.stone);
  if (state.category !== ALL) params.set("categoria", state.category);
  if (state.lines.length) params.set("linha", state.lines.join(","));
  if (state.sort !== "curadoria") params.set("ordem", state.sort);
  const query = params.toString();
  return query ? `?${query}` : "";
}
