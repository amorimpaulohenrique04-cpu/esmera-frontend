import Arrow from "../../components/esmera/Arrow.tsx";
import CollectionExplorer from "../../islands/CollectionExplorer.tsx";
import type {
  CatalogFilter,
  CollectionSort,
} from "../../lib/payload/catalog.ts";
import type { StorefrontProductV2 } from "../../lib/esmera/storefront.ts";
import type { MaterialFacet } from "../../loaders/Esmera/MaterialFacets.ts";
import { categoryDisplayName } from "../../lib/esmera/displayName.ts";
import type { SubcategoryNav } from "../../lib/esmera/subcategories.ts";

export interface Props {
  /** Mantido por compatibilidade; o cabeçalho não mostra mais sobretítulo. */
  eyebrow?: string;
  title?: string;
  /** @format textarea */
  text?: string;
  products?: StorefrontProductV2[];
  totalDocs?: number;
  hasNextPage?: boolean;
  endpoint?: string;
  ctaLabel?: string;
  ctaHref?: string;
  emptyStateTitle?: string;
  emptyStateCopy?: string;
  filters?: {
    visible: CatalogFilter[];
    categories: Array<{ title: string; slug: string }>;
    materials: MaterialFacet[];
    q: string;
    category: string;
    materialValues: string[];
    availability: string;
    sort: CollectionSort;
  };
  pagination?: { page: number; totalPages: number; baseHref: string };
  /** Foto de ambiente do cabeçalho (vem do CMS quando cadastrada). */
  image?: { url: string; alt: string } | null;
  /** Links de subcategoria sob o título. */
  subnav?: SubcategoryNav | null;
}

export default function Collection({
  title = "",
  text = "",
  products = [],
  totalDocs = products.length,
  endpoint = "/api/esmera-collection",
  ctaLabel = "",
  ctaHref = "",
  emptyStateTitle = "Nenhum objeto publicado no momento.",
  emptyStateCopy = "",
  filters,
  pagination,
  image = null,
  subnav = null,
}: Props) {
  const displayTitle = title ? categoryDisplayName(title) : "";
  const collectionFilters = filters ?? {
    visible: [
      "category",
      "material",
      "availability",
      "sort",
    ] as CatalogFilter[],
    categories: [],
    materials: [],
    q: "",
    category: "",
    materialValues: [],
    availability: "",
    sort: "editorial" as CollectionSort,
  };

  return (
    <section
      id="catalog"
      class="esv-collection esv-collection-v2-section esv-section"
      aria-labelledby={title ? "esv-collection-title" : undefined}
      aria-label={title ? undefined : "Coleção"}
    >
      <header
        class={`esv-collection-head${image ? " has-image" : ""}`}
      >
        {image && (
          <figure class="esv-collection-head-media">
            <img
              src={image.url}
              alt={image.alt}
              width={1920}
              height={800}
              {...{ fetchPriority: "high" }}
              decoding="async"
            />
          </figure>
        )}
        <div class="esv-shell esv-collection-head-copy">
          <nav class="esv-collection-crumbs" aria-label="Navegação estrutural">
            <a href="/">Início</a>
            <span aria-hidden="true">/</span>
            <a href="/colecao">Coleções</a>
            {displayTitle && <span aria-hidden="true">/</span>}
            {displayTitle && <span aria-current="page">{displayTitle}</span>}
          </nav>
          {displayTitle && <h1 id="esv-collection-title">{displayTitle}</h1>}
          {text && <p class="esv-collection-head-line">{text}</p>}
        </div>
      </header>

      {subnav && (
        <nav
          class="esv-shell esv-collection-subnav"
          aria-label={`Categorias de ${subnav.label}`}
        >
          <ul>
            {subnav.links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  aria-current={link.current ? "page" : undefined}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div class="esv-shell">
        <h2 class="esv-sr-only">Peças da coleção</h2>
        <CollectionExplorer
          initialItems={products}
          initialTotalDocs={totalDocs}
          initialPage={pagination?.page ?? 1}
          initialTotalPages={pagination?.totalPages ?? 1}
          baseHref={pagination?.baseHref ?? "/colecao"}
          endpoint={endpoint}
          visibleFilters={collectionFilters.visible}
          categories={collectionFilters.categories}
          materials={collectionFilters.materials}
          initial={{
            q: collectionFilters.q,
            category: collectionFilters.category,
            materials: collectionFilters.materialValues,
            availability: collectionFilters.availability,
            sort: collectionFilters.sort,
          }}
          emptyStateTitle={emptyStateTitle}
          emptyStateCopy={emptyStateCopy}
        />
      </div>

      {ctaLabel && ctaHref && (
        <div class="esv-shell esv-collection-end">
          <a class="esv-text-link" href={ctaHref}>
            {ctaLabel} <Arrow size={14} />
          </a>
        </div>
      )}


    </section>
  );
}
