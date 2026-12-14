import { collectionFacetCategories } from "../../lib/esmera/categoryFacets.ts";
import type { StorefrontCategory } from "../../lib/payload/navigation.ts";

function category(
  slug: string,
  nodeType: StorefrontCategory["nodeType"],
  overrides: Partial<StorefrontCategory> = {},
): StorefrontCategory {
  return {
    id: slug,
    title: slug,
    label: slug,
    slug,
    description: "",
    order: 1,
    parentId: null,
    showInMenu: true,
    menuVisibility: "both",
    nodeType,
    href: nodeType === "collection" ? `/colecao/${slug}` : `/pagina/${slug}`,
    external: nodeType === "external",
    highlights: [],
    ...overrides,
  };
}

Deno.test("P1 category facet exposes only real collection nodes", () => {
  const result = collectionFacetCategories([
    category("bandejas", "collection"),
    category("contato", "editorial"),
    category("duvidas-frequentes", "editorial"),
    category("falar-com-a-esmera", "external", {
      href: "https://example.com",
      external: true,
    }),
    category("pecas", "group"),
    category("bandejas", "collection"),
  ]);

  const slugs = result.map((item) => item.slug);
  if (slugs.length !== 1 || slugs[0] !== "bandejas") {
    throw new Error(`unexpected category facets: ${JSON.stringify(slugs)}`);
  }
});

function channel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((offset) =>
    Number.parseInt(value.slice(offset, offset + 2), 16)
  );
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

Deno.test("P1 secondary text token meets WCAG AA on Esmera light surfaces", async () => {
  // Secondary-text tokens live in static/css/tokens.css (single source of
  // truth); static/css/motion.css (ex-accessibility-p1) keeps the placeholder override
  // that consumes them but no longer redefines the color itself.
  const [tokensCss, p1Css] = await Promise.all([
    Deno.readTextFile("static/css/tokens.css"),
    Deno.readTextFile("static/css/motion.css"),
  ]);
  // Resolve aliases (--muted: var(--color-ink-2)) down to the hex value.
  const resolve = (token: string, depth = 0): string | undefined => {
    const raw = tokensCss.match(new RegExp(`${token}:\\s*([^;]+);`))?.[1]
      ?.trim();
    const alias = raw?.match(/^var\((--[\w-]+)\)$/)?.[1];
    if (alias && depth < 4) return resolve(alias, depth + 1);
    return raw?.match(/^#[0-9A-Fa-f]{6}$/) ? raw : undefined;
  };
  for (const token of ["--muted", "--color-ink-2"]) {
    const value = resolve(token);
    if (!value) throw new Error(`P1 ${token} token is missing`);
    assertAA(value);
  }

  if (!/input::placeholder[\s\S]*opacity:\s*1/.test(p1Css)) {
    throw new Error("collection placeholder must not dilute the AA token");
  }
});

function assertAA(muted: string) {
  for (const background of ["#F3F0E8", "#E9E5DC"]) {
    const ratio = contrast(muted, background);
    if (ratio < 4.5) {
      throw new Error(
        `${muted} on ${background} is only ${ratio.toFixed(2)}:1`,
      );
    }
  }
}

Deno.test("P1 category sanitization is wired into page and API queries", async () => {
  const [page, api] = await Promise.all([
    Deno.readTextFile("routes/colecao/index.tsx"),
    Deno.readTextFile("routes/api/esmera-collection.ts"),
  ]);
  if (!api.includes("catalogFacetCategories(chrome)")) {
    throw new Error("collection API category sanitization is not wired");
  }
  // A página editorial valida o endereço contra as categorias reais do
  // catálogo: valor desconhecido em ?category=/?pedra=/?categoria= é ignorado.
  if (!page.includes("stateFromParams(url.searchParams, facets)")) {
    throw new Error("collection page category sanitization is not wired");
  }
  const { stateFromParams } = await import(
    "../../lib/esmera/collectionEditorial.ts"
  );
  const facets = [{ value: "colecao-jadeita", label: "Jadeíta", count: 1 }];
  const state = stateFromParams(
    new URLSearchParams("category=<script>&categoria=xss&pedra=nada"),
    facets,
  );
  if (state.stone !== "todas" || state.category !== "todas") {
    throw new Error("unknown categories must be ignored");
  }
  if (
    stateFromParams(new URLSearchParams("category=colecao-jadeita"), facets)
      .stone !== "colecao-jadeita"
  ) {
    throw new Error("legacy ?category= links must keep working");
  }
});
