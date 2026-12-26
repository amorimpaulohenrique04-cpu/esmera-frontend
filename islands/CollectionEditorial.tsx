import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { StorefrontProductV2 } from "../lib/esmera/storefront.ts";
import {
  ALL,
  CATEGORY_TABS,
  type CollectionFacet,
  type CollectionState,
  DEFAULT_HERO,
  displayLabel,
  drawerCount,
  EMPTY_STATE,
  facetLabel,
  facetOptions,
  filterProducts,
  heroFor,
  LINE_SLUGS,
  paramsFromState,
  PRICE_RANGES,
  type SortKey,
  stoneOptions,
} from "../lib/esmera/collectionEditorial.ts";
import CollectionProductCard from "../components/esmera/CollectionProductCard.tsx";
import { useWhatsAppClearance } from "../lib/esmera/useWhatsAppClearance.ts";
import { repeatedTitleDetails } from "../lib/esmera/titleDetails.ts";
import { loadFullProduct } from "../lib/esmera/fullProduct.ts";
import QuickBuyPanel, {
  type QuickBuyRequest,
} from "../components/esmera/QuickBuyPanel.tsx";

interface Props {
  products: StorefrontProductV2[];
  facets: CollectionFacet[];
  /** Posição de cada peça na ordem "mais recentes" do catálogo. */
  newest: string[];
  initial: CollectionState;
  /** Caminho onde os filtros ficam no endereço (/colecao). */
  basePath: string;
  /** Página de uma categoria (/colecao/[slug]): título e texto do CMS. */
  page?: { slug: string; title: string; description: string };
}

const CLOSE = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);
const SORT_LABELS: Record<SortKey, string> = {
  curadoria: "Curadoria",
  "preco-asc": "Menor preço",
  "preco-desc": "Maior preço",
  novidades: "Novidades",
};

const countLabel = (total: number) => total === 1 ? "1 peça" : `${total} peças`;

function DensityIcon({ cols }: { cols: number }) {
  const width = cols === 2 ? 6 : cols === 3 ? 3.6 : 2.5;
  const gap = cols === 2 ? 2 : cols === 3 ? 1.6 : 1.2;
  return (
    <svg viewBox="0 0 14 14" aria-hidden="true">
      {Array.from({ length: cols }, (_, column) =>
        [0, 1].map((row) => (
          <rect
            key={`${column}-${row}`}
            x={column * (width + gap)}
            y={row * 7.5}
            width={width}
            height="6.5"
          />
        )))}
    </svg>
  );
}

export default function CollectionEditorial(
  { products, facets, newest, initial, basePath, page }: Props,
) {
  const [state, setState] = useState<CollectionState>(initial);
  const [draft, setDraft] = useState<CollectionState>(initial);
  const [cols, setCols] = useState(3);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quick, setQuick] = useState<QuickBuyRequest | null>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerTrigger = useRef<HTMLElement | null>(null);
  const quickId = useRef(0);

  const stones = useMemo(() => stoneOptions(facets), [facets]);
  const tabs = useMemo(() => facetOptions(facets, CATEGORY_TABS), [facets]);
  const lines = useMemo(() => facetOptions(facets, LINE_SLUGS), [facets]);
  const newestRank = useMemo(
    () => new Map(newest.map((id, index) => [id, index])),
    [newest],
  );
  const items = useMemo(
    () => filterProducts(products, state, newestRank),
    [products, state, newestRank],
  );
  const details = useMemo(() => repeatedTitleDetails(items), [items]);
  const draftTotal = useMemo(
    () => filterProducts(products, draft, newestRank).length,
    [products, draft, newestRank],
  );
  const activeStone = stones.find((stone) => stone.slug === state.stone);
  const label = (slug: string) => facetLabel(facets, slug);
  const onPage = page &&
    (state.category === page.slug || state.lines.includes(page.slug));
  // A pedra vem antes; senão, a categoria da página com o texto do CMS.
  const hero = activeStone
    ? heroFor(
      activeStone,
      page?.slug === activeStone.slug ? page.description : "",
    )
    : onPage
    ? {
      eyebrow: DEFAULT_HERO.eyebrow,
      title: displayLabel(page.title),
      desc: page.description,
    }
    : DEFAULT_HERO;
  const current = activeStone?.label ??
    (state.category !== ALL ? label(state.category) : null) ??
    (onPage ? displayLabel(page.title) : null);

  // Os filtros ficam no endereço, para o link levar à mesma vitrine.
  useEffect(() => {
    // Enquanto a categoria da página segue aplicada, o endereço fica nela
    // (/colecao/kits?pedra=…); sem ela, volta para /colecao?….
    const slug = page?.slug;
    const kept = slug !== undefined &&
      (state.stone === slug || state.category === slug ||
        state.lines.includes(slug));
    const next = kept
      ? `${basePath}/${slug}${
        paramsFromState({
          ...state,
          stone: state.stone === slug ? ALL : state.stone,
          category: state.category === slug ? ALL : state.category,
          lines: state.lines.filter((line) => line !== slug),
        })
      }`
      : `${basePath}${paramsFromState(state)}`;
    if (next !== `${location.pathname}${location.search}`) {
      history.replaceState(history.state, "", next);
    }
  }, [state]);

  const apply = (patch: Partial<CollectionState>) =>
    setState((current) => ({ ...current, ...patch }));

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

  // Gaveta de filtros: trava a página, Esc fecha, foco fica dentro.
  useEffect(() => {
    if (!drawerOpen) return;
    const body = document.body;
    const scrollY = globalThis.scrollY;
    const old = { position: body.style.position, top: body.style.top };
    Object.assign(body.style, {
      position: "fixed",
      top: `-${scrollY}px`,
      width: "100%",
    });
    const frame = requestAnimationFrame(() =>
      drawerRef.current?.querySelector<HTMLElement>("button")?.focus()
    );
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>("button,input"),
      );
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    globalThis.addEventListener("keydown", keydown);
    return () => {
      cancelAnimationFrame(frame);
      globalThis.removeEventListener("keydown", keydown);
      Object.assign(body.style, { ...old, width: "" });
      globalThis.scrollTo({ top: scrollY, behavior: "auto" });
      drawerTrigger.current?.focus({ preventScroll: true });
    };
  }, [drawerOpen]);

  const openDrawer = (event: MouseEvent) => {
    drawerTrigger.current = event.currentTarget as HTMLElement;
    setDraft(state);
    setDrawerOpen(true);
  };

  // O filtro da própria página (/colecao/[slug]) não vira chip: o título já
  // diz onde se está, e "Limpar tudo" volta a ele, não ao catálogo inteiro.
  const own = (slug: string) => slug === page?.slug;
  const pageBase = (sort: SortKey): CollectionState => {
    const base = { ...EMPTY_STATE, sort };
    if (!page) return base;
    if (initial.stone === page.slug) return { ...base, stone: page.slug };
    if (initial.lines.includes(page.slug)) {
      return { ...base, lines: [page.slug] };
    }
    if (initial.category === page.slug) {
      return { ...base, category: page.slug };
    }
    return base;
  };
  const chips: Array<{ label: string; remove: () => void }> = [];
  if (activeStone && !own(activeStone.slug)) {
    chips.push({
      label: `Pedra: ${activeStone.label}`,
      remove: () => apply({ stone: ALL }),
    });
  }
  if (state.category !== ALL && !own(state.category)) {
    chips.push({
      label: `Categoria: ${label(state.category)}`,
      remove: () => apply({ category: ALL }),
    });
  }
  for (const line of state.lines.filter((item) => !own(item))) {
    chips.push({
      label: `Linha: ${label(line)}`,
      remove: () =>
        apply({ lines: state.lines.filter((item) => item !== line) }),
    });
  }
  const range = PRICE_RANGES.find((item) => item.value === state.price);
  if (range) {
    chips.push({
      label: `Valor: ${range.label.replace("De ", "")}`,
      remove: () => apply({ price: "all" }),
    });
  }
  if (state.customizable) {
    chips.push({
      label: "Personalizáveis",
      remove: () => apply({ customizable: false }),
    });
  }
  const filterCount = drawerCount(state);
  // O bloco "Sob medida" aparece na vitrine sem filtros (na página da
  // categoria, sem filtros além dela).
  const showInterlude =
    JSON.stringify(state) === JSON.stringify(pageBase(state.sort)) &&
    items.length >= 6;
  const gridKey = JSON.stringify(state);
  const gridRef = useRef<HTMLDivElement>(null);
  useWhatsAppClearance(gridRef, [gridKey]);

  return (
    <>
      <div class="esm-collection">
        <section class="container collection-hero" id="topo">
          <nav aria-label="Navegação estrutural">
            <ol class="breadcrumb-list">
              <li>
                <a href="/">Início</a>
              </li>
              <li class="breadcrumb-sep" aria-hidden="true">/</li>
              {current
                ? (
                  <>
                    <li>
                      <a href={basePath}>Todas as peças</a>
                    </li>
                    <li class="breadcrumb-sep" aria-hidden="true">/</li>
                    <li class="breadcrumb-current" aria-current="page">
                      {current}
                    </li>
                  </>
                )
                : (
                  <li class="breadcrumb-current" aria-current="page">
                    Todas as peças
                  </li>
                )}
            </ol>
          </nav>

          <div class="hero-grid">
            <div>
              <p class="eyebrow">{hero.eyebrow}</p>
              <h1 class="hero-title">{hero.title}</h1>
            </div>
            {hero.desc && <p class="hero-desc">{hero.desc}</p>}
          </div>

          <div
            class="stone-rail-wrap"
            role="group"
            aria-label="Filtrar por pedra natural"
          >
            <button
              type="button"
              class={`stone-chip${state.stone === ALL ? " is-active" : ""}`}
              aria-pressed={state.stone === ALL}
              onClick={() => apply({ stone: ALL })}
            >
              <span class="stone-swatch swatch-all" />
              <span>Todas as pedras</span>
            </button>
            {stones.map((stone) => (
              <button
                type="button"
                key={stone.slug}
                class={`stone-chip${
                  state.stone === stone.slug ? " is-active" : ""
                }`}
                aria-pressed={state.stone === stone.slug}
                onClick={() => apply({ stone: stone.slug })}
              >
                <span class={`stone-swatch swatch-${stone.swatch}`} />
                <span>{stone.label}</span>
              </button>
            ))}
          </div>
        </section>

        <div class="utility-bar" id="vitrine">
          <div class="utility-inner">
            <div class="utility-left">
              <button
                type="button"
                class="filter-trigger-btn"
                aria-haspopup="dialog"
                aria-expanded={drawerOpen}
                onClick={openDrawer}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <line x1="4" y1="7" x2="20" y2="7" />
                  <line x1="7" y1="12" x2="17" y2="12" />
                  <line x1="10" y1="17" x2="14" y2="17" />
                </svg>
                <span>Filtros</span>
                {filterCount > 0 && (
                  <span class="filter-count-pill tabular">{filterCount}</span>
                )}
              </button>

              <div class="cat-tabs" role="group" aria-label="Categorias">
                {[{ value: ALL, label: "Todas" }, ...tabs].map((tab) => (
                  <button
                    type="button"
                    key={tab.value}
                    class={`cat-tab${
                      state.category === tab.value ? " is-active" : ""
                    }`}
                    aria-pressed={state.category === tab.value}
                    onClick={() => apply({ category: tab.value })}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div class="utility-right">
              <span class="results-count tabular" aria-live="polite">
                {countLabel(items.length)}
              </span>

              <div
                class="density-toggle"
                role="group"
                aria-label="Visualização da grade"
              >
                {[2, 3, 4].map((value) => (
                  <button
                    type="button"
                    key={value}
                    class={`density-btn${cols === value ? " is-active" : ""}`}
                    data-cols={value}
                    aria-label={`${value} colunas`}
                    aria-pressed={cols === value}
                    onClick={() => setCols(value)}
                  >
                    <DensityIcon cols={value} />
                  </button>
                ))}
              </div>

              <label class="sort-wrap">
                <span>Ordenar:</span>
                <select
                  class="sort-select"
                  value={state.sort}
                  onChange={(event) =>
                    apply({ sort: event.currentTarget.value as SortKey })}
                >
                  {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                    <option key={key} value={key}>{SORT_LABELS[key]}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>

        <div class="container catalog-section">
          <h2 class="esm-sr-only">Peças da coleção</h2>
          {chips.length > 0 && (
            <div class="active-filters-bar">
              {chips.map((chip) => (
                <span class="active-chip" key={chip.label}>
                  {chip.label}
                  <button
                    type="button"
                    aria-label={`Remover filtro ${chip.label}`}
                    onClick={chip.remove}
                  >
                    ×
                  </button>
                </span>
              ))}
              <button
                type="button"
                class="clear-all-link"
                onClick={() => setState(pageBase(state.sort))}
              >
                Limpar tudo
              </button>
            </div>
          )}

          <div
            class={`catalog-grid cols-${cols}`}
            key={gridKey}
            ref={gridRef}
          >
            {items.length === 0
              ? (
                <div class="empty-state">
                  <h3>Nenhuma peça encontrada com esses critérios.</h3>
                  <p>
                    Experimente limpar os filtros ou explorar outras pedras
                    naturais do ateliê.
                  </p>
                  <button
                    type="button"
                    class="btn-emerald"
                    onClick={() => setState(EMPTY_STATE)}
                  >
                    Ver toda a coleção
                  </button>
                </div>
              )
              : items.flatMap((product, index) => {
                const card = (
                  <CollectionProductCard
                    key={product.id}
                    product={product}
                    index={index}
                    detail={details.get(product.id)}
                    onQuick={openQuick}
                  />
                );
                return showInterlude && index === 5
                  ? [
                    card,
                    <section
                      key="interlude"
                      class="editorial-interlude"
                      aria-label="Projetos sob medida"
                    >
                      <div>
                        <p class="eyebrow">Ateliê &amp; Arquitetura</p>
                        <h2 class="interlude-title">
                          Sob medida para o seu projeto.
                        </h2>
                        <p class="interlude-desc">
                          Desenvolvemos peças em dimensões especiais e seleções
                          exclusivas de blocos para residências, lavabos
                          autorais e escritórios de arquitetura.
                        </p>
                      </div>
                      <a class="btn-outline-dark" href="/contato">
                        Conversar com o ateliê &rarr;
                      </a>
                    </section>,
                  ]
                  : [card];
              })}
          </div>
        </div>

        <div
          class={`backdrop${drawerOpen ? " is-visible" : ""}`}
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          ref={drawerRef}
          class={`filter-drawer${drawerOpen ? " is-open" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-hidden={drawerOpen ? undefined : "true"}
          inert={!drawerOpen || undefined}
          aria-label="Filtros da coleção"
        >
          <div class="drawer-head">
            <h2 class="drawer-title">Refinar coleção</h2>
            <button
              type="button"
              class="close-btn"
              aria-label="Fechar filtros"
              onClick={() => setDrawerOpen(false)}
            >
              {CLOSE}
            </button>
          </div>

          <div class="filter-body">
            {lines.length > 0 && (
              <div class="filter-group">
                <p class="filter-group-title">Linha</p>
                <div class="filter-options">
                  {lines.map((line) => (
                    <label class="filter-check" key={line.value}>
                      <span class="filter-check-left">
                        <input
                          type="checkbox"
                          checked={draft.lines.includes(line.value)}
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              lines: event.currentTarget.checked
                                ? [...draft.lines, line.value]
                                : draft.lines.filter((item) =>
                                  item !== line.value
                                ),
                            })}
                        />
                        {line.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div class="filter-group">
              <p class="filter-group-title">Faixa de valor</p>
              <div class="filter-options">
                {[{ value: "all", label: "Qualquer valor" }, ...PRICE_RANGES]
                  .map((option) => (
                    <label class="filter-check" key={option.value}>
                      <span class="filter-check-left">
                        <input
                          type="radio"
                          name="esm-price-range"
                          checked={draft.price === option.value}
                          onChange={() =>
                            setDraft({ ...draft, price: option.value })}
                        />
                        {option.label}
                      </span>
                    </label>
                  ))}
              </div>
            </div>
            <div class="filter-group">
              <p class="filter-group-title">Personalização</p>
              <div class="filter-options">
                <label class="filter-check">
                  <span class="filter-check-left">
                    <input
                      type="checkbox"
                      checked={draft.customizable}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          customizable: event.currentTarget.checked,
                        })}
                    />
                    Apenas peças com frase personalizável
                  </span>
                </label>
              </div>
            </div>
          </div>

          <div class="filter-footer">
            <button
              type="button"
              class="btn-outline"
              onClick={() =>
                setDraft({
                  ...draft,
                  lines: [],
                  price: "all",
                  customizable: false,
                })}
            >
              Limpar
            </button>
            <button
              type="button"
              class="btn-emerald"
              onClick={() => {
                setState(draft);
                setDrawerOpen(false);
              }}
            >
              {draftTotal === 1 ? "Ver 1 peça" : `Ver ${draftTotal} peças`}
            </button>
          </div>
        </aside>
      </div>
      <QuickBuyPanel
        request={quick}
        inertSelectors={[".esv-header", "footer", ".esm-collection"]}
      />
    </>
  );
}
