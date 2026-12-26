import { Fragment } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import CollectionProductCard from "../components/esmera/CollectionProductCard.tsx";
import QuickBuyPanel, {
  type QuickBuyRequest,
} from "../components/esmera/QuickBuyPanel.tsx";
import { loadFullProduct } from "../lib/esmera/fullProduct.ts";
import { collectionPageHref } from "../lib/esmera/collectionPagination.ts";
import { CATALOG_MEDIA_REVISION } from "../lib/esmera/catalogMediaRevision.ts";
import type { CatalogFilter, CollectionSort } from "../lib/payload/catalog.ts";
import type { StorefrontProductV2 } from "../lib/esmera/storefront.ts";
import type { MaterialFacet } from "../loaders/Esmera/MaterialFacets.ts";
import type { SubcategoryNav } from "../lib/esmera/subcategories.ts";
import type { AmbientTile } from "../lib/esmera/collectionAmbient.ts";

export interface CollectionExplorerProps {
  initialItems: StorefrontProductV2[];
  initialTotalDocs: number;
  initialPage: number;
  initialTotalPages: number;
  baseHref: string;
  endpoint: string;
  visibleFilters: CatalogFilter[];
  categories: Array<{ title: string; slug: string }>;
  materials: MaterialFacet[];
  initial: {
    q: string;
    category: string;
    materials: string[];
    availability: string;
    sort: CollectionSort;
  };
  emptyStateTitle: string;
  emptyStateCopy: string;
  /** Subcategorias como opções à esquerda da barra fixa. */
  subnav?: SubcategoryNav | null;
  /** Foto de ambiente depois das 6 primeiras peças. */
  tile?: AmbientTile | null;
}

/** A foto de ambiente entra depois desta quantidade de peças. */
const TILE_AFTER = 6;

interface CollectionResponse {
  items: StorefrontProductV2[];
  pagination: {
    page: number;
    totalPages: number;
    totalDocs: number;
    hasNextPage: boolean;
  };
}

const availabilityOptions = [
  ["available", "Disponível"],
  ["unique", "Peça única"],
  ["limited", "Edição limitada"],
  ["made_to_order", "Sob encomenda"],
] as const;

const sortOptions: Array<[CollectionSort, string]> = [
  ["editorial", "Seleção editorial"],
  ["newest", "Novidades"],
  ["price-asc", "Menor preço"],
  ["price-desc", "Maior preço"],
  ["name", "Nome"],
];

interface FacetSelectProps {
  id: string;
  value: string;
  options: ReadonlyArray<readonly [string, string]>;
  ariaLabel: string;
  onChange: (value: string) => void;
  /** Texto fixo no gatilho (ex.: "Ordenar"); sem ele, mostra a opção atual. */
  triggerLabel?: string;
}

function FacetSelect({
  id,
  value,
  options,
  ariaLabel,
  onChange,
  triggerLabel,
}: FacetSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(
    0,
    options.findIndex(([optionValue]) => optionValue === value),
  );
  const selectedLabel = options[selectedIndex]?.[1] ?? options[0]?.[1] ?? "";

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    const timer = globalThis.setTimeout(
      () => optionRefs.current[selectedIndex]?.focus(),
      0,
    );
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
      globalThis.clearTimeout(timer);
    };
  }, [open, selectedIndex]);

  const selectOption = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const focusOption = (index: number) => {
    const nextIndex = (index + options.length) % options.length;
    optionRefs.current[nextIndex]?.focus();
  };

  return (
    <div class="esv-facet-select" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        class="esv-facet-select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        <span>{triggerLabel ?? selectedLabel}</span>
        <svg aria-hidden="true" viewBox="0 0 12 8" width="12" height="8">
          <path
            d="m1 1.25 5 5 5-5"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="1"
          />
        </svg>
      </button>
      {open && (
        <div
          id={`${id}-listbox`}
          class="esv-facet-select-list"
          role="listbox"
          aria-label={ariaLabel}
        >
          {options.map(([optionValue, label], index) => (
            <button
              key={optionValue || "all"}
              ref={(element) => {
                optionRefs.current[index] = element;
              }}
              type="button"
              role="option"
              aria-selected={optionValue === value}
              class={optionValue === value ? "is-selected" : ""}
              onClick={() => selectOption(optionValue)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  focusOption(index + 1);
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  focusOption(index - 1);
                } else if (event.key === "Home") {
                  event.preventDefault();
                  focusOption(0);
                } else if (event.key === "End") {
                  event.preventDefault();
                  focusOption(options.length - 1);
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type FilterDrawerPhase = "closed" | "opening" | "open" | "closing";

interface FilterState {
  q: string;
  category: string;
  materials: string[];
  availability: string;
  sort: CollectionSort;
  page: number;
}

function paramsFromState(state: FilterState, materialValues = state.materials) {
  const params = new URLSearchParams();
  if (state.q.trim().length >= 2) params.set("q", state.q.trim());
  if (state.category) params.set("category", state.category);
  for (const material of materialValues) params.append("material", material);
  if (state.availability) params.set("availability", state.availability);
  if (state.sort !== "editorial") params.set("sort", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  return params;
}

function rawMaterialValues(
  selected: string[],
  facets: MaterialFacet[],
): string[] {
  return [
    ...new Set(selected.flatMap((value) => {
      const facet = facets.find((item) => item.value === value);
      return facet?.queryValues.length ? facet.queryValues : [value];
    })),
  ];
}

function countLabel(total: number): string {
  return `${total} ${total === 1 ? "peça" : "peças"}`;
}

/** Coleções até este tamanho aparecem inteiras, sem "Ver mais". */
const SHOW_ALL_UP_TO = 30;

export default function CollectionExplorer(props: CollectionExplorerProps) {
  const [quick, setQuick] = useState<QuickBuyRequest | null>(null);
  const quickId = useRef(0);
  const openQuick = async (
    product: StorefrontProductV2,
    origin: HTMLElement,
  ) => {
    const id = ++quickId.current;
    const full = await loadFullProduct(product.slug);
    if (id !== quickId.current || !origin.isConnected) return;
    if (full) setQuick({ product: full, origin, id });
    else {globalThis.dispatchEvent(
        new CustomEvent("esmera:favorites-toast", {
          detail: {
            text: "Não foi possível carregar a peça. Tente novamente.",
          },
        }),
      );}
  };
  const [items, setItems] = useState(props.initialItems);
  const [totalDocs, setTotalDocs] = useState(props.initialTotalDocs);
  const [page, setPage] = useState(props.initialPage);
  const [totalPages, setTotalPages] = useState(props.initialTotalPages);
  const [qInput, setQInput] = useState(props.initial.q);
  const [q, setQ] = useState(props.initial.q);
  const [category, setCategory] = useState(props.initial.category);
  const [materials, setMaterials] = useState<string[]>(props.initial.materials);
  const [availability, setAvailability] = useState(props.initial.availability);
  const [sort, setSort] = useState<CollectionSort>(props.initial.sort);
  const [filterPhase, setFilterPhase] = useState<FilterDrawerPhase>("closed");
  const [searchOpen, setSearchOpen] = useState(props.initial.q.length > 0);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const filterTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState("");
  const controllerRef = useRef<AbortController | null>(null);
  const firstFilterRun = useRef(true);
  const retryPage = useRef(props.initialPage);
  const retryNavigation = useRef(false);
  const filterExitTimer = useRef<
    ReturnType<typeof globalThis.setTimeout> | null
  >(null);
  const filtersOpen = filterPhase !== "closed";

  const finalizeFilterClose = () => {
    if (filterExitTimer.current !== null) {
      globalThis.clearTimeout(filterExitTimer.current);
      filterExitTimer.current = null;
    }
    setFilterPhase("closed");
  };

  const setFiltersOpen = (next: boolean | ((current: boolean) => boolean)) => {
    const shouldOpen = typeof next === "function" ? next(filtersOpen) : next;
    if (shouldOpen) {
      if (filterExitTimer.current !== null) {
        globalThis.clearTimeout(filterExitTimer.current);
      }
      setFilterPhase("opening");
      requestAnimationFrame(() => setFilterPhase("open"));
      return;
    }
    if (!filtersOpen || filterPhase === "closing") return;
    setFilterPhase("closing");
    filterExitTimer.current = globalThis.setTimeout(finalizeFilterClose, 240);
  };

  useEffect(() => {
    const timer = globalThis.setTimeout(() => setQ(qInput.trim()), 180);
    return () => globalThis.clearTimeout(timer);
  }, [qInput]);

  // Gaveta de filtros: trava a rolagem, foca o primeiro controle, prende o
  // Tab dentro dela, fecha no Esc e devolve o foco ao "Filtrar".
  useEffect(() => {
    if (!filtersOpen) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const drawer = drawerRef.current;
    const focusables = () =>
      Array.from(
        drawer?.querySelectorAll<HTMLElement>(
          "button:not([disabled]), [href], input, [tabindex]:not([tabindex='-1'])",
        ) ?? [],
      );
    const timer = globalThis.setTimeout(() => focusables()[0]?.focus(), 30);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setFiltersOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      globalThis.clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = previous;
      filterTriggerRef.current?.focus({ preventScroll: true });
    };
  }, [filtersOpen]);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  /**
   * replace: novo filtro/ordem, volta à página 1 e troca a lista.
   * append: "Ver mais peças", acrescenta a página seguinte à lista.
   */
  const load = async (nextPage: number, append = false) => {
    retryPage.current = nextPage;
    retryNavigation.current = append;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    if (!append) setReplacing(true);
    setError("");

    const state: FilterState = {
      q,
      category,
      materials,
      availability,
      sort,
      page: nextPage,
    };
    const requestParams = paramsFromState(
      state,
      rawMaterialValues(materials, props.materials),
    );
    const endpoint = new URL(props.endpoint, globalThis.location.origin);
    for (
      const key of [
        "q",
        "category",
        "material",
        "availability",
        "sort",
        "page",
      ]
    ) {
      endpoint.searchParams.delete(key);
    }
    requestParams.forEach((value, key) =>
      endpoint.searchParams.append(key, value)
    );
    // Force the same card media revision for page 2+ and filter changes.
    endpoint.searchParams.set("_cardMedia", CATALOG_MEDIA_REVISION);

    try {
      const response = await fetch(endpoint.toString(), {
        signal: controller.signal,
        headers: { accept: "application/json" },
      });
      if (!response.ok) throw new Error("collection_unavailable");
      const data = await response.json() as CollectionResponse;
      if (controller.signal.aborted) return;
      if (append) {
        setItems((current) => {
          const seen = new Set(current.map((item) => item.id));
          return [
            ...current,
            ...data.items.filter((item) => !seen.has(item.id)),
          ];
        });
      } else {
        setItems(data.items);
      }
      setPage(data.pagination.page);
      setTotalPages(data.pagination.totalPages);
      setTotalDocs(data.pagination.totalDocs);

      // A URL guarda filtros e ordem; "Ver mais" não muda a URL.
      if (!append) {
        const serialized = paramsFromState({ ...state, page: 1 }).toString();
        globalThis.history.replaceState(
          globalThis.history.state,
          "",
          `${globalThis.location.pathname}${
            serialized ? `?${serialized}` : ""
          }`,
        );
      }
    } catch {
      if (!controller.signal.aborted) {
        setError("Não foi possível atualizar a coleção agora.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setReplacing(false);
      }
    }
  };

  useEffect(() => {
    if (firstFilterRun.current) {
      firstFilterRun.current = false;
      return;
    }
    void load(1);
    return () => controllerRef.current?.abort();
  }, [q, category, materials, availability, sort]);

  // A subcategoria atual pode estar fora da área visível da lista: traz para perto.
  const optionsRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = optionsRef.current;
    const current = list?.querySelector<HTMLElement>("[aria-current='page']");
    if (!list || !current) return;
    const overflow = current.offsetLeft + current.offsetWidth -
      list.clientWidth;
    if (overflow > 0) list.scrollLeft = overflow + 64;
  }, []);

  // Back/forward must restore both the URL and its server-rendered filters.
  useEffect(() => {
    const restore = () => globalThis.location.reload();
    globalThis.addEventListener("popstate", restore);
    return () => globalThis.removeEventListener("popstate", restore);
  }, []);

  const hasMore = page < totalPages;

  const loadMore = (event: MouseEvent) => {
    if (
      event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey
    ) return;
    event.preventDefault();
    if (!loading) void load(page + 1, true);
  };

  // Coleções pequenas aparecem inteiras.
  useEffect(() => {
    if (totalDocs <= SHOW_ALL_UP_TO && hasMore && !loading && !error) {
      void load(page + 1, true);
    }
  }, [totalDocs, page, totalPages, loading, error]);

  const refinementCount = (category ? 1 : 0) + materials.length +
    (availability ? 1 : 0);
  // A foto de ambiente acompanha a coleção inteira, não uma busca ou filtro.
  const showTile = Boolean(props.tile) && refinementCount === 0 &&
    q.length < 2 && items.length > TILE_AFTER;
  const paginationParams = paramsFromState({
    q,
    category,
    materials,
    availability,
    sort,
    page: 1,
  }, rawMaterialValues(materials, props.materials));
  const hrefForPage = (targetPage: number) =>
    collectionPageHref(props.baseHref, paginationParams, targetPage);

  const activeFilters = useMemo(() => {
    const chips: Array<{ key: string; label: string; clear: () => void }> = [];
    if (q.length >= 2) {
      chips.push({
        key: "q",
        label: `Busca: ${q}`,
        clear: () => {
          setQInput("");
          setQ("");
        },
      });
    }
    if (category) {
      const label = props.categories.find((item) => item.slug === category)
        ?.title || category;
      chips.push({ key: "category", label, clear: () => setCategory("") });
    }
    for (const material of materials) {
      const label = props.materials.find((item) => item.value === material)
        ?.label || material;
      chips.push({
        key: `material:${material}`,
        label,
        clear: () =>
          setMaterials((current) =>
            current.filter((value) => value !== material)
          ),
      });
    }
    if (availability) {
      const label = availabilityOptions.find(([value]) =>
        value === availability
      )
        ?.[1] || availability;
      chips.push({
        key: "availability",
        label,
        clear: () => setAvailability(""),
      });
    }
    return chips;
  }, [q, category, materials, availability, props.categories, props.materials]);

  const clearRefinements = () => {
    setCategory("");
    setMaterials([]);
    setAvailability("");
  };

  const clearAllFilters = () => {
    setQInput("");
    setQ("");
    clearRefinements();
  };

  const toggleMaterial = (value: string) => {
    setMaterials((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  };

  const renderActiveChips = () =>
    activeFilters.map((chip) => (
      <button type="button" key={chip.key} onClick={chip.clear}>
        {chip.label}
        <span aria-hidden="true">×</span>
      </button>
    ));

  return (
    <>
      <div class="esv-collection-v2" aria-busy={loading ? "true" : "false"}>
        <div class="esv-collection-bar">
          <div
            class={`esv-collection-bar-line${
              props.subnav ? " has-subnav" : ""
            }`}
          >
            {props.subnav && (
              <nav
                class="esv-collection-bar-options"
                aria-label={`Categorias de ${props.subnav.label}`}
              >
                <ul ref={optionsRef}>
                  {props.subnav.links.map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        aria-current={link.current ? "page" : undefined}
                      >
                        <span
                          class="esv-collection-bar-mark"
                          aria-hidden="true"
                        />
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            <div class="esv-collection-bar-tools">
              <p class="esv-collection-bar-count" aria-live="polite">
                {countLabel(totalDocs)}
              </p>
              <button
                ref={filterTriggerRef}
                class="esv-collection-bar-action"
                type="button"
                aria-haspopup="dialog"
                aria-expanded={filtersOpen}
                aria-controls="esv-collection-filters"
                onClick={() => setFiltersOpen((value) => !value)}
              >
                Filtrar{refinementCount > 0 ? ` (${refinementCount})` : ""}
                <span class="esv-collection-bar-plus" aria-hidden="true">
                  +
                </span>
              </button>
              <div class="esv-collection-bar-sort">
                <FacetSelect
                  id="esv-sort"
                  ariaLabel="Ordenar coleção"
                  triggerLabel={sort === "editorial"
                    ? "Ordenar"
                    : `Ordenar: ${
                      sortOptions.find(([value]) => value === sort)?.[1] ?? ""
                    }`}
                  value={sort}
                  options={sortOptions}
                  onChange={(value) => setSort(value as CollectionSort)}
                />
              </div>

              <div
                class={`esv-collection-bar-search${
                  searchOpen ? " is-open" : ""
                }`}
                role="search"
              >
                {searchOpen && (
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={qInput}
                    placeholder="Buscar nesta coleção"
                    aria-label="Buscar nesta coleção"
                    autocomplete="off"
                    onInput={(event) => setQInput(event.currentTarget.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        setQInput("");
                        setQ("");
                        setSearchOpen(false);
                      }
                    }}
                  />
                )}
                <button
                  type="button"
                  class="esv-collection-bar-search-toggle"
                  aria-label={searchOpen
                    ? "Fechar busca"
                    : "Buscar nesta coleção"}
                  aria-expanded={searchOpen}
                  onClick={() => {
                    if (searchOpen) {
                      setQInput("");
                      setQ("");
                    }
                    setSearchOpen((open) => !open);
                  }}
                >
                  {searchOpen ? "Fechar" : "Buscar"}
                </button>
              </div>
            </div>
          </div>

          {activeFilters.length > 0 && (
            <div
              class="esv-collection-bar-chips"
              aria-label="Filtros aplicados"
            >
              {renderActiveChips()}
              <button
                type="button"
                class="esv-collection-bar-clear"
                onClick={clearAllFilters}
              >
                Limpar tudo
              </button>
            </div>
          )}
        </div>

        {filterPhase !== "closed" && (
          <button
            type="button"
            class={`esv-collection-drawer-backdrop is-${filterPhase}`}
            aria-label="Fechar filtros"
            tabIndex={-1}
            onClick={() => setFiltersOpen(false)}
          />
        )}

        <div
          ref={drawerRef}
          id="esv-collection-filters"
          class={`esv-collection-drawer is-${filterPhase}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="esv-collection-filters-title"
          hidden={filterPhase === "closed"}
          onTransitionEnd={(event) => {
            if (
              filterPhase === "closing" &&
              event.currentTarget === event.target &&
              event.propertyName === "transform"
            ) finalizeFilterClose();
          }}
        >
          <div class="esv-collection-drawer-head">
            <h2 id="esv-collection-filters-title">Filtrar</h2>
            <button
              class="esv-collection-drawer-close"
              type="button"
              aria-label="Fechar filtros"
              onClick={() => setFiltersOpen(false)}
            >
              Fechar <span aria-hidden="true">×</span>
            </button>
          </div>

          <div class="esv-collection-drawer-fields">
            {props.visibleFilters.includes("category") &&
              props.categories.length > 0 && (
              <div class="esv-collection-drawer-field">
                <span class="esv-collection-drawer-legend">Categoria</span>
                <div
                  class="esv-collection-drawer-options is-single"
                  role="group"
                  aria-label="Filtrar por categoria"
                >
                  {[
                    ["", "Todas"] as const,
                    ...props.categories.map((item) =>
                      [item.slug, item.title] as const
                    ),
                  ].map(([value, label]) => {
                    const selected = category === value;
                    return (
                      <button
                        type="button"
                        key={value || "all"}
                        class={selected ? "is-selected" : ""}
                        aria-pressed={selected}
                        onClick={() => setCategory(value)}
                      >
                        <span
                          class="esv-collection-drawer-mark"
                          aria-hidden="true"
                        />
                        <span class="esv-collection-drawer-label">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {props.visibleFilters.includes("material") &&
              props.materials.length > 0 && (
              <div class="esv-collection-drawer-field">
                <span class="esv-collection-drawer-legend">Matéria</span>
                <div
                  class="esv-collection-drawer-options"
                  role="group"
                  aria-label="Filtrar por matéria"
                >
                  {props.materials.map((item) => {
                    const selected = materials.includes(item.value);
                    return (
                      <button
                        type="button"
                        key={item.value}
                        class={selected ? "is-selected" : ""}
                        aria-pressed={selected}
                        aria-label={`${item.label}, ${countLabel(item.count)}`}
                        onClick={() => toggleMaterial(item.value)}
                      >
                        <span
                          class="esv-collection-drawer-mark"
                          aria-hidden="true"
                        />
                        <span class="esv-collection-drawer-label">
                          {item.label}
                        </span>
                        <span
                          class="esv-collection-drawer-count"
                          aria-hidden="true"
                        >
                          {item.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {props.visibleFilters.includes("availability") && (
              <div class="esv-collection-drawer-field">
                <span class="esv-collection-drawer-legend">
                  Disponibilidade
                </span>
                <div
                  class="esv-collection-drawer-options is-single"
                  role="group"
                  aria-label="Filtrar por disponibilidade"
                >
                  {availabilityOptions.map(([value, label]) => {
                    const selected = availability === value;
                    return (
                      <button
                        type="button"
                        key={value}
                        class={selected ? "is-selected" : ""}
                        aria-pressed={selected}
                        onClick={() => setAvailability(selected ? "" : value)}
                      >
                        <span
                          class="esv-collection-drawer-mark"
                          aria-hidden="true"
                        />
                        <span class="esv-collection-drawer-label">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div class="esv-collection-drawer-actions">
            <button
              type="button"
              class="esv-collection-drawer-reset"
              disabled={refinementCount === 0}
              onClick={clearRefinements}
            >
              Limpar
            </button>
            <button
              class="esv-collection-drawer-apply"
              type="button"
              onClick={() => setFiltersOpen(false)}
            >
              Ver {countLabel(totalDocs)}
            </button>
          </div>
        </div>

        {error && (
          <div class="esv-collection-v2-error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() =>
                void load(retryPage.current, retryNavigation.current)}
            >
              Tentar novamente
            </button>
            <a href={hrefForPage(retryPage.current)}>Abrir página completa</a>
          </div>
        )}

        {items.length > 0
          ? (
            <div
              id="esv-collection-results"
              tabIndex={-1}
              class={`esv-collection-v2-grid${replacing ? " is-updating" : ""}`}
              role="list"
            >
              {items.map((item, index) => (
                <Fragment key={item.id}>
                  {showTile && index === TILE_AFTER && props.tile && (
                    <div class="esv-collection-tile" role="listitem">
                      <a href={props.tile.href}>
                        <span class="esv-collection-tile-media">
                          <img
                            src={props.tile.url}
                            alt={props.tile.alt}
                            width={1122}
                            height={1402}
                            loading="lazy"
                            decoding="async"
                          />
                        </span>
                        <span class="esv-collection-tile-caption">
                          <span>{props.tile.label}</span>
                          <span class="esv-collection-tile-link">
                            Ver peças
                          </span>
                        </span>
                      </a>
                    </div>
                  )}
                  <CollectionProductCard
                    product={item}
                    index={index}
                    onQuick={openQuick}
                  />
                </Fragment>
              ))}
            </div>
          )
          : !loading && (
            <div class="esv-collection-v2-empty" role="status">
              <p>{props.emptyStateTitle}</p>
              {props.emptyStateCopy && <p>{props.emptyStateCopy}</p>}
            </div>
          )}

        {loading && items.length === 0 && (
          <div
            class="esv-collection-v2-grid esv-collection-v2-skeleton-grid"
            aria-hidden="true"
          >
            {Array.from({ length: 8 }).map((_, index) => (
              <div class="esv-collection-v2-skeleton" key={index}>
                <span />
                <i />
                <i />
              </div>
            ))}
          </div>
        )}

        {hasMore && totalDocs > SHOW_ALL_UP_TO && (
          <div class="esv-collection-more">
            <p class="esv-collection-more-count">
              {items.length} de {countLabel(totalDocs)}
            </p>
            <span class="esv-collection-more-progress" aria-hidden="true">
              <span
                style={{
                  width: `${Math.round((items.length / totalDocs) * 100)}%`,
                }}
              />
            </span>
            <a
              class="esv-collection-more-button"
              href={hrefForPage(page + 1)}
              onClick={loadMore}
              aria-busy={loading ? "true" : "false"}
            >
              {loading ? "Carregando…" : "Ver mais peças"}
            </a>
          </div>
        )}
      </div>
      <QuickBuyPanel
        request={quick}
        inertSelectors={[".esv-header", "footer", ".esv-collection-v2"]}
      />
    </>
  );
}
