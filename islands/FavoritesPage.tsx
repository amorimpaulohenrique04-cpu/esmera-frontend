import { loadFavoriteProducts } from "../lib/esmera/favoritesCatalog.ts";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { optimizePayloadMediaURL } from "../lib/esmera/mediaVariant.ts";
import type { EsmeraObject } from "../lib/payload/types.ts";
import FavoritesRecovery from "../components/esmera/FavoritesRecovery.tsx";
import {
  addFavoriteToBag,
  favoriteAction,
  favoritePriceLabel,
  showFavoritesToast,
} from "../lib/esmera/favoriteActions.ts";
import {
  firstName,
  readProfile,
  readWishlistIds,
  setFavorite,
  subscribeWishlist,
} from "../lib/esmera/wishlist.ts";

export interface Props {
  /** Mostra "Já salvou peças antes?" (precisa das rotas do CMS). */
  recovery?: boolean;
}

type Sort = "recent" | "price-asc" | "price-desc";

const ALL = "TODOS";
const REMOVE_MS = 280;

function readIDs(): string[] {
  return readWishlistIds().filter((id) => /^\d+$/.test(id));
}

function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
      <path
        d="M12 20.5 4.6 13a4.5 4.5 0 0 1 6.4-6.3l1 1 1-1a4.5 4.5 0 0 1 6.4 6.3Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path
        d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"
        fill="none"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

/** Página /favoritos no layout do modelo "Favoritos" (grade alinhada). */
export default function FavoritesPage({ recovery = false }: Props) {
  const [ids, setIds] = useState<string[]>([]);
  const [items, setItems] = useState<EsmeraObject[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [category, setCategory] = useState(ALL);
  const [sort, setSort] = useState<Sort>("recent");
  const [removing, setRemoving] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState("");
  const [identified, setIdentified] = useState(true);
  const requestId = useRef(0);
  const removeTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const itemMap = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );
  const itemMapRef = useRef(itemMap);
  itemMapRef.current = itemMap;
  // Mais recentes primeiro: o último salvo fica no fim da lista local.
  const saved = [...ids].reverse()
    .map((id) => itemMap.get(id))
    .filter((item): item is EsmeraObject => Boolean(item));

  const categories = [
    ...new Set(
      saved.map((item) => item.category?.trim() ?? "").filter(Boolean),
    ),
  ];
  const activeCategory = category === ALL || categories.includes(category)
    ? category
    : ALL;

  const visible = saved.filter((item) =>
    activeCategory === ALL || item.category?.trim() === activeCategory
  );
  if (sort !== "recent") {
    // Peças sob consulta ficam no fim em qualquer ordem de preço.
    const value = (item: EsmeraObject) =>
      item.isInquiry || typeof item.priceCents !== "number"
        ? null
        : item.priceCents;
    visible.sort((a, b) => {
      const pa = value(a);
      const pb = value(b);
      if (pa === null && pb === null) return 0;
      if (pa === null) return 1;
      if (pb === null) return -1;
      return sort === "price-asc" ? pa - pb : pb - pa;
    });
  }
  const bagReady = saved.filter((item) => favoriteAction(item) === "bag");

  const load = async (nextIds: string[]) => {
    const current = ++requestId.current;
    setIds(nextIds);
    if (nextIds.length === 0) {
      setStatus("ready");
      return;
    }
    if (nextIds.every((id) => itemMapRef.current.has(id))) {
      setStatus("ready");
      return;
    }
    setStatus("loading");
    try {
      const nextItems = await loadFavoriteProducts(nextIds);
      if (current !== requestId.current) return;
      setItems((
        cached,
      ) => [
        ...new Map([...cached, ...nextItems].map((item) => [item.id, item]))
          .values(),
      ]);
      setStatus("ready");
    } catch {
      if (current === requestId.current) setStatus("error");
    }
  };

  useEffect(() => {
    void load(readIDs());
    setIdentified(Boolean(readProfile()));
  }, []);

  useEffect(() => {
    const onSync = () => {
      setIdentified(Boolean(readProfile()));
      void load(readIDs());
    };
    const unsubscribe = subscribeWishlist(onSync);
    return () => {
      unsubscribe();
      requestId.current++;
      for (const timer of removeTimers.current.values()) {
        globalThis.clearTimeout(timer);
      }
    };
  }, []);

  const remove = (product: EsmeraObject) => {
    if (removeTimers.current.has(product.id)) return;
    const position = readWishlistIds().indexOf(product.id);
    setFeedback("");
    setRemoving((current) => new Set(current).add(product.id));
    const timer = globalThis.setTimeout(() => {
      removeTimers.current.delete(product.id);
      setRemoving((current) => {
        const next = new Set(current);
        next.delete(product.id);
        return next;
      });
      setFavorite(product.id, false);
      showFavoritesToast("Peça removida dos favoritos", {
        label: "Desfazer",
        run: () => setFavorite(product.id, true, { position }),
      });
    }, REMOVE_MS);
    removeTimers.current.set(product.id, timer);
  };

  const openProduct = (product: EsmeraObject, trigger: HTMLElement) => {
    globalThis.dispatchEvent(
      new CustomEvent("esmera:open-product", {
        detail: { product, trigger },
      }),
    );
  };

  // A sacola abre ao lado, como no modelo.
  const addToBag = (product: EsmeraObject) => {
    if (!addFavoriteToBag(product, false)) {
      showFavoritesToast("Não foi possível adicionar a peça. Tente novamente.");
    }
  };

  const addAll = () => {
    if (bagReady.length === 0) return;
    const count =
      bagReady.filter((product) => addFavoriteToBag(product)).length;
    if (count === 0) {
      showFavoritesToast(
        "Não foi possível adicionar as peças. Tente novamente.",
      );
      return;
    }
    globalThis.dispatchEvent(new CustomEvent("esmera:open-bag"));
    showFavoritesToast(
      count === 1
        ? "1 peça adicionada ao carrinho"
        : `${count} peças adicionadas ao carrinho`,
    );
  };

  const share = () =>
    globalThis.dispatchEvent(new CustomEvent("esmera:favorites-share"));

  const count = ids.length;
  const countLabel = count === 1 ? "1 peça salva" : `${count} peças salvas`;

  const renderAction = (product: EsmeraObject) => {
    const action = favoriteAction(product);
    if (action === "archive") {
      return <span class="esm-fp-cta is-muted">Indisponível</span>;
    }
    if (action === "bag") {
      return (
        <button
          type="button"
          class="esm-fp-cta"
          onClick={() => addToBag(product)}
        >
          Adicionar ao carrinho
        </button>
      );
    }
    return (
      <button
        type="button"
        class="esm-fp-cta"
        onClick={(event) => openProduct(product, event.currentTarget)}
      >
        {action === "inquiry"
          ? "Consultar peça"
          : action === "choose"
          ? "Escolher opção"
          : "Personalizar"}
      </button>
    );
  };

  const header = (
    <>
      <nav class="esm-fp-crumbs" aria-label="Navegação estrutural">
        <ol>
          <li>
            <a href="/">Início</a>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">Favoritos</li>
        </ol>
      </nav>
      <header class="esm-fp-head">
        <div>
          <h1>Favoritos</h1>
          {status === "ready" && count > 0 && (
            <p class="esm-fp-count tabular">{countLabel}</p>
          )}
        </div>
        {status === "ready" && saved.length > 0 && (
          <div class="esm-fp-actions">
            <button type="button" class="esm-fp-share" onClick={share}>
              <ShareIcon />
              Compartilhar lista
            </button>
            {bagReady.length > 0 && (
              <button type="button" class="esm-fp-addall" onClick={addAll}>
                Adicionar tudo ao carrinho
              </button>
            )}
          </div>
        )}
      </header>
    </>
  );

  if (status === "loading") {
    return (
      <div class="esm-fp">
        {header}
        <p class="esm-fp-state" role="status">Carregando sua seleção…</p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div class="esm-fp">
        {header}
        <div class="esm-fp-state">
          <p>Não foi possível carregar seus favoritos agora.</p>
          <button
            type="button"
            class="esm-fp-link"
            onClick={() => void load(readIDs())}
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  if (count === 0) {
    return (
      <div class="esm-fp">
        {header}
        <div class="esm-fp-empty">
          <span class="esm-fp-empty-icon">
            <HeartIcon />
          </span>
          <h2>Sua seleção está vazia</h2>
          <p>
            Toque no coração das peças que chamaram sua atenção para reunir suas
            escolhas aqui e retomá-las quando quiser.
          </p>
          <a class="esm-fp-primary" href="/colecao">Explorar coleção</a>
          {feedback && <p class="esm-fp-feedback" role="status">{feedback}</p>}
          {recovery && !identified && (
            <FavoritesRecovery
              onRecovered={(name, total) =>
                setFeedback(
                  total > 0
                    ? `Seleção recuperada${
                      name ? `, ${firstName(name)}` : ""
                    }. Suas peças estão de volta.`
                    : "Número confirmado. Ainda não há peças salvas nele.",
                )}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div class="esm-fp">
      {header}

      {feedback && <p class="esm-fp-feedback" role="status">{feedback}</p>}

      <div class="esm-fp-controls">
        {categories.length > 1
          ? (
            <div
              class="esm-fp-tabs"
              role="group"
              aria-label="Filtrar por categoria"
            >
              {[ALL, ...categories].map((value) => (
                <button
                  type="button"
                  key={value}
                  class="esm-fp-tab"
                  aria-pressed={activeCategory === value ? "true" : "false"}
                  onClick={() => setCategory(value)}
                >
                  {value === ALL ? "Todos" : value}
                </button>
              ))}
            </div>
          )
          : <span />}
        <label class="esm-fp-sort">
          <span>Ordenar:</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.currentTarget.value as Sort)}
          >
            <option value="recent">Recentes</option>
            <option value="price-asc">Menor preço</option>
            <option value="price-desc">Maior preço</option>
          </select>
        </label>
      </div>

      {visible.length === 0
        ? (
          <div class="esm-fp-category-empty">
            <p>Nenhuma peça salva nesta categoria.</p>
            <button
              type="button"
              class="esm-fp-link"
              onClick={() => setCategory(ALL)}
            >
              Ver todas as peças salvas
            </button>
          </div>
        )
        : (
          <ul class="esm-fp-grid">
            {visible.map((product) => (
              <li
                class={`esm-fp-card${
                  removing.has(product.id) ? " is-removing" : ""
                }`}
                key={product.id}
              >
                <div class="esm-fp-media">
                  <button
                    type="button"
                    class="esm-fp-media-link"
                    aria-label={`Ver detalhes de ${product.title}`}
                    onClick={(event) =>
                      openProduct(product, event.currentTarget)}
                  >
                    {product.image && (
                      <img
                        src={optimizePayloadMediaURL(product.image, 800)}
                        alt={product.alt}
                        width="1200"
                        height="800"
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    class="esm-fp-heart"
                    aria-label={`Remover ${product.title} dos favoritos`}
                    title="Remover dos favoritos"
                    onClick={() => remove(product)}
                  >
                    <HeartIcon filled />
                  </button>
                </div>
                <h2 class="esm-fp-title">
                  <button
                    type="button"
                    onClick={(event) =>
                      openProduct(product, event.currentTarget)}
                  >
                    {product.title}
                  </button>
                </h2>
                <p class="esm-fp-material">{product.material || ""}</p>
                <p class="esm-fp-price tabular">
                  {favoritePriceLabel(product)}
                </p>
                <div class="esm-fp-cta-slot">{renderAction(product)}</div>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
