import { loadFavoriteProducts } from "../lib/esmera/favoritesCatalog.ts";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { optimizePayloadMediaURL } from "../lib/esmera/mediaVariant.ts";
import {
  addFavoriteToBag,
  favoriteAction,
  favoritePriceLabel as priceLabel,
} from "../lib/esmera/favoriteActions.ts";
import {
  type FavoriteRequest,
  firstName,
  formatPhoneMask,
  normalizePhone,
  readProfile,
  readWishlistIds,
  setFavorite,
  subscribeWishlist,
  syncLeadFavorite,
  type WishlistProfile,
  type WishlistSyncDetail,
  writeProfile,
} from "../lib/esmera/wishlist.ts";
import type { EsmeraObject } from "../lib/payload/types.ts";

export interface Props {
  /** Link wa.me do atendimento; sem ele, a lista não vai para o WhatsApp. */
  whatsappHref?: string;
}

type View = "gate" | "drawer" | "share";
type Toast = { text: string; action?: { label: string; run: () => void } };

const EXIT_MS = 200;

function HeartGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
      <path
        d="M12 20.5 4.6 13a4.5 4.5 0 0 1 6.4-6.3l1 1 1-1a4.5 4.5 0 0 1 6.4 6.3Z"
        fill="none"
        stroke="currentColor"
        stroke-width="1.35"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function CloseGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M18 6 6 18M6 6l12 12"
        stroke="currentColor"
        stroke-width="1.35"
        stroke-linecap="round"
      />
    </svg>
  );
}

function withText(base: string, message: string): string {
  if (!base) return "";
  try {
    const url = new URL(base);
    url.searchParams.set("text", message);
    return url.toString();
  } catch {
    return "";
  }
}

function canMoveToBag(product: EsmeraObject): boolean {
  return favoriteAction(product) === "bag";
}

export default function FavoritesCenter({ whatsappHref = "" }: Props) {
  const [view, setView] = useState<View | null>(null);
  const [closing, setClosing] = useState(false);
  const [request, setRequest] = useState<FavoriteRequest | null>(null);
  const [profile, setProfile] = useState<WishlistProfile | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{ name?: boolean; phone?: boolean }>(
    {},
  );
  const [ids, setIds] = useState<string[]>([]);
  const [items, setItems] = useState<EsmeraObject[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">(
    "idle",
  );
  const [bagged, setBagged] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<Toast | null>(null);
  const [copied, setCopied] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const toastRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const exitTimer = useRef<ReturnType<typeof setTimeout>>();
  const viewRef = useRef<View | null>(null);
  const requestId = useRef(0);
  // A prévia volta para a gaveta só quando foi aberta por ela.
  const shareFromDrawer = useRef(false);
  viewRef.current = view;

  const itemMap = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );
  const itemMapRef = useRef(itemMap);
  itemMapRef.current = itemMap;
  // Mais recentes primeiro, como no modelo.
  const ordered = [...ids].reverse()
    .map((id) => itemMap.get(id))
    .filter((item): item is EsmeraObject => Boolean(item));
  const movable = ordered.filter((item) =>
    canMoveToBag(item) &&
    !bagged.has(item.id)
  );

  // ----------------------------------------------------------------- toast
  const showToast = (next: Toast) => {
    setToast(next);
    globalThis.clearTimeout(toastTimer.current);
    toastTimer.current = globalThis.setTimeout(
      () => setToast(null),
      next.action ? 4200 : 2400,
    );
  };

  // O aviso fica na camada superior (popover) para aparecer sobre a gaveta.
  useEffect(() => {
    const element = toastRef.current;
    if (!element) return;
    const popover = element as HTMLDivElement & {
      showPopover?: () => void;
      hidePopover?: () => void;
    };
    try {
      if (toast) {
        popover.hidePopover?.();
        popover.showPopover?.();
      } else popover.hidePopover?.();
    } catch {
      // Sem suporte a popover: o aviso segue fixo na tela.
    }
  }, [toast, view]);

  // --------------------------------------------------------------- dialog
  const open = (next: View) => {
    globalThis.clearTimeout(exitTimer.current);
    if (!viewRef.current) {
      returnFocus.current = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    }
    setClosing(false);
    setView(next);
  };

  const close = (after?: () => void) => {
    if (!viewRef.current) {
      after?.();
      return;
    }
    setClosing(true);
    globalThis.clearTimeout(exitTimer.current);
    exitTimer.current = globalThis.setTimeout(() => {
      // Fecha antes do novo desenho: sem a vista, o fundo reapareceria.
      dialogRef.current?.close();
      setView(null);
      setClosing(false);
      setRequest(null);
      const target = returnFocus.current;
      returnFocus.current = null;
      if (after) after();
      else if (target?.isConnected) target.focus({ preventScroll: true });
    }, EXIT_MS);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (view && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute("open", "");
      }
    }
    if (!view && dialog.open) dialog.close();
    document.documentElement.classList.toggle("esm-fav-lock", Boolean(view));
  }, [view]);

  useEffect(() => {
    if (view === "gate") {
      const timer = globalThis.setTimeout(() => {
        const target = !name.trim() ? nameRef.current : phoneRef.current;
        target?.focus({ preventScroll: true });
      }, 60);
      return () => globalThis.clearTimeout(timer);
    }
  }, [view]);

  // ---------------------------------------------------------------- data
  const load = async (nextIds: string[]) => {
    const current = ++requestId.current;
    if (
      nextIds.length === 0 || nextIds.every((id) => itemMapRef.current.has(id))
    ) {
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

  const openDrawer = () => {
    const current = readProfile();
    const currentIds = readWishlistIds();
    setProfile(current);
    setIds(currentIds);
    if (!current && currentIds.length === 0) {
      openGate(null);
      return;
    }
    open("drawer");
    void load(currentIds);
  };

  const openGate = (next: FavoriteRequest | null) => {
    const current = readProfile();
    setProfile(current);
    setRequest(next);
    setName(current?.name ?? "");
    setPhone(current ? formatPhoneMask(current.phone) : "");
    setErrors({});
    open("gate");
  };

  useEffect(() => {
    setProfile(readProfile());
    setIds(readWishlistIds());

    const onGate = (event: Event) =>
      openGate((event as CustomEvent<FavoriteRequest | null>).detail ?? null);
    const onOpen = () => openDrawer();
    const onBagSync = (event: Event) => {
      const ids = (event as CustomEvent<{ ids: string[] }>).detail?.ids;
      if (Array.isArray(ids)) setBagged(new Set(ids));
    };
    const onSync = (event: Event) => {
      const detail = (event as CustomEvent<WishlistSyncDetail>).detail;
      if (!detail?.notify) return;
      showToast(
        detail.favorited
          ? {
            text: "Salvo nos seus favoritos",
            action: { label: "Ver lista", run: () => openDrawer() },
          }
          : { text: "Removido dos favoritos" },
      );
    };
    // A página /favoritos usa o mesmo aviso e a mesma prévia do WhatsApp.
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<Toast>).detail;
      if (detail?.text) showToast(detail);
    };
    const onShare = () => {
      const currentIds = readWishlistIds();
      setProfile(readProfile());
      setIds(currentIds);
      if (currentIds.length === 0 || !whatsappHref) return;
      shareFromDrawer.current = false;
      open("share");
      void load(currentIds);
    };
    const unsubscribe = subscribeWishlist(() => {
      const nextIds = readWishlistIds();
      setIds(nextIds);
      setProfile(readProfile());
      if (viewRef.current === "drawer" || viewRef.current === "share") {
        void load(nextIds);
      }
    });
    globalThis.addEventListener("esmera:favorites-toast", onToast);
    globalThis.addEventListener("esmera:bag-sync", onBagSync);
    globalThis.addEventListener("esmera:favorites-share", onShare);
    globalThis.addEventListener("esmera:favorites-gate", onGate);
    globalThis.addEventListener("esmera:favorites-open", onOpen);
    globalThis.addEventListener("esmera:wishlist-sync", onSync);
    return () => {
      unsubscribe();
      requestId.current++;
      globalThis.removeEventListener("esmera:favorites-toast", onToast);
      globalThis.removeEventListener("esmera:bag-sync", onBagSync);
      globalThis.removeEventListener("esmera:favorites-share", onShare);
      globalThis.removeEventListener("esmera:favorites-gate", onGate);
      globalThis.removeEventListener("esmera:favorites-open", onOpen);
      globalThis.removeEventListener("esmera:wishlist-sync", onSync);
      globalThis.clearTimeout(toastTimer.current);
      globalThis.clearTimeout(exitTimer.current);
      document.documentElement.classList.remove("esm-fav-lock");
    };
  }, []);

  // ---------------------------------------------------------------- gate
  const submitGate = (event: Event) => {
    event.preventDefault();
    // Lê os campos direto: cobre o preenchimento automático do navegador.
    const cleanName = (nameRef.current?.value ?? name).trim();
    const normalized = normalizePhone(phoneRef.current?.value ?? phone);
    const nextErrors = {
      name: cleanName.length < 2,
      phone: !normalized,
    };
    setErrors(nextErrors);
    if (nextErrors.name) {
      nameRef.current?.focus();
      return;
    }
    if (!normalized) {
      phoneRef.current?.focus();
      return;
    }

    globalThis.clearTimeout(exitTimer.current);
    const nextProfile = { name: cleanName, phone: normalized };
    writeProfile(nextProfile);
    setProfile(nextProfile);
    const pending = request;
    setRequest(null);

    if (pending) {
      setFavorite(pending.id, true, { title: pending.title, sync: false });
      void syncLeadFavorite(nextProfile, pending.id, "add");
      close();
      showToast({
        text: `Salvo para ${firstName(cleanName)}`,
        action: { label: "Ver lista", run: () => openDrawer() },
      });
      return;
    }
    for (const id of readWishlistIds()) {
      void syncLeadFavorite(nextProfile, id, "add");
    }
    setIds(readWishlistIds());
    open("drawer");
    void load(readWishlistIds());
  };

  // -------------------------------------------------------------- drawer
  const remove = (product: EsmeraObject) => {
    const position = readWishlistIds().indexOf(product.id);
    setFavorite(product.id, false);
    showToast({
      text: `“${product.title}” removido`,
      action: {
        label: "Desfazer",
        run: () => setFavorite(product.id, true, { position }),
      },
    });
  };

  const openProduct = (product: EsmeraObject) =>
    close(() =>
      globalThis.dispatchEvent(
        new CustomEvent("esmera:open-product", {
          detail: { product, handoff: true },
        }),
      )
    );

  const moveToBag = (product: EsmeraObject, quiet = false) => {
    const added = addFavoriteToBag(product);
    if (added) {
      setBagged((current) => new Set(current).add(product.id));
      if (!quiet) {
        showToast({
          text: "Adicionado ao carrinho",
          action: { label: "Ver carrinho", run: openBag },
        });
      }
    } else if (!quiet) {
      showToast({
        text: "Não foi possível adicionar a peça. Tente novamente.",
      });
    }
    return added;
  };

  const moveAll = () => {
    if (movable.length === 0) return;
    const count = movable.filter((product) => moveToBag(product, true)).length;
    if (count === 0) {
      showToast({
        text: "Não foi possível adicionar as peças. Tente novamente.",
      });
      return;
    }
    showToast({
      text: count === 1
        ? "1 peça adicionada ao carrinho"
        : `${count} peças adicionadas ao carrinho`,
      action: { label: "Ver carrinho", run: openBag },
    });
  };

  function openBag() {
    close(() => globalThis.dispatchEvent(new CustomEvent("esmera:open-bag")));
  }

  // --------------------------------------------------------------- share
  const message = useMemo(() => {
    const lines = [
      profile
        ? `Olá, Esméra! Sou ${profile.name} e salvei estas peças nos meus favoritos:`
        : "Olá, Esméra! Salvei estas peças nos meus favoritos:",
      "",
      ...ordered.map((product, index) =>
        `${index + 1}. ${product.title}${
          product.code ? ` [${product.code}]` : ""
        } — ${priceLabel(product)}`
      ),
      "",
      "Pode me ajudar com mais detalhes sobre disponibilidade?",
    ];
    return lines.join("\n");
  }, [ids, items, profile]);
  const shareHref = status === "ready" && ordered.length > 0
    ? withText(whatsappHref, message)
    : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      globalThis.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast({ text: "Não foi possível copiar agora" });
    }
  };

  // -------------------------------------------------------------- render
  const count = ids.length;
  const countLabel = count === 1 ? "1 peça" : `${count} peças`;
  const submitLabel = request
    ? "Salvar nos favoritos"
    : profile
    ? "Atualizar dados"
    : "Acessar meus favoritos";

  const renderGate = () => (
    <form class="esm-fav-gate" onSubmit={submitGate} noValidate>
      <div class="esm-fav-handle" aria-hidden="true" />
      <div class="esm-fav-gate-top">
        <div>
          <p class="esm-fav-eyebrow">Curadoria pessoal</p>
          <h2 class="esm-fav-gate-title" id="esm-fav-title">
            Salve suas peças favoritas.
          </h2>
        </div>
        <button
          type="button"
          class="esm-fav-close"
          aria-label="Fechar"
          onClick={() =>
            close()}
        >
          <CloseGlyph />
        </button>
      </div>
      <p class="esm-fav-gate-desc">
        Informe seu nome e WhatsApp uma única vez para guardar sua seleção na
        Esméra e retomá-la quando quiser.
      </p>

      {request && (
        <div class="esm-fav-preview">
          <span class="esm-fav-preview-thumb">
            {request.image && (
              <img
                src={optimizePayloadMediaURL(request.image, 240)}
                alt=""
                width="76"
                height="57"
                decoding="async"
              />
            )}
          </span>
          <span>
            <span class="esm-fav-preview-eyebrow">Peça selecionada</span>
            <span class="esm-fav-preview-name">{request.title}</span>
            {request.price && (
              <span class="esm-fav-preview-price">{request.price}</span>
            )}
          </span>
        </div>
      )}

      <div class="esm-fav-fields">
        <label class="esm-fav-field">
          <span>Seu nome</span>
          <input
            ref={nameRef}
            type="text"
            name="name"
            autocomplete="name"
            maxLength={80}
            value={name}
            class={errors.name ? "has-error" : ""}
            aria-invalid={errors.name ? "true" : undefined}
            aria-describedby={errors.name ? "esm-fav-name-error" : undefined}
            placeholder="Como podemos chamar você?"
            onInput={(event) => {
              setName(event.currentTarget.value);
              if (event.currentTarget.value.trim().length >= 2) {
                setErrors((current) => ({ ...current, name: false }));
              }
            }}
          />
          {errors.name && (
            <small id="esm-fav-name-error" role="alert">
              Informe seu nome para continuar.
            </small>
          )}
        </label>
        <label class="esm-fav-field">
          <span>WhatsApp</span>
          <input
            ref={phoneRef}
            type="tel"
            name="phone"
            inputMode="tel"
            autocomplete="tel"
            maxLength={15}
            value={phone}
            class={errors.phone ? "has-error tabular" : "tabular"}
            aria-invalid={errors.phone ? "true" : undefined}
            aria-describedby={errors.phone ? "esm-fav-phone-error" : undefined}
            placeholder="(87) 99999-9999"
            onInput={(event) => {
              const masked = formatPhoneMask(event.currentTarget.value);
              event.currentTarget.value = masked;
              setPhone(masked);
              if (normalizePhone(masked)) {
                setErrors((current) => ({ ...current, phone: false }));
              }
            }}
          />
          {errors.phone && (
            <small id="esm-fav-phone-error" role="alert">
              Informe um WhatsApp válido com DDD.
            </small>
          )}
        </label>
      </div>

      <button type="submit" class="esm-fav-primary">{submitLabel}</button>
      <p class="esm-fav-privacy">
        Sem senha: seu WhatsApp identifica sua lista.{" "}
        <a href="/politica-de-privacidade">Privacidade</a>
      </p>
    </form>
  );

  const renderItem = (product: EsmeraObject) => {
    const meta = [product.material, product.category].filter(Boolean)[0];
    const done = bagged.has(product.id);
    let action;
    const kind = favoriteAction(product);
    if (kind === "archive") {
      action = <span class="esm-fav-note">Indisponível</span>;
    } else if (kind !== "bag") {
      action = (
        <button
          type="button"
          class="esm-fav-move"
          onClick={() => openProduct(product)}
        >
          {kind === "inquiry"
            ? "Consultar"
            : kind === "choose"
            ? "Escolher opção"
            : "Personalizar"}
        </button>
      );
    } else if (canMoveToBag(product)) {
      action = (
        <button
          type="button"
          class={`esm-fav-move${done ? " is-done" : ""}`}
          disabled={done}
          onClick={() => moveToBag(product)}
        >
          {done ? "No carrinho ✓" : "Mover p/ carrinho"}
        </button>
      );
    }
    return (
      <li class="esm-fav-item" key={product.id}>
        <button
          type="button"
          class="esm-fav-thumb"
          aria-label={`Ver detalhes de ${product.title}`}
          onClick={() => openProduct(product)}
        >
          {product.image && (
            <img
              src={optimizePayloadMediaURL(product.image, 320)}
              alt=""
              width="104"
              height="78"
              loading="lazy"
              decoding="async"
            />
          )}
        </button>
        <div class="esm-fav-item-body">
          <div class="esm-fav-item-top">
            <span class="esm-fav-item-name">{product.title}</span>
            <button
              type="button"
              class="esm-fav-remove"
              aria-label={`Remover ${product.title} dos favoritos`}
              onClick={() => remove(product)}
            >
              Remover
            </button>
          </div>
          {meta && <p class="esm-fav-item-meta">{meta}</p>}
          <div class="esm-fav-item-bottom">
            <span class="esm-fav-item-price tabular">
              {priceLabel(product)}
            </span>
            {action}
          </div>
        </div>
      </li>
    );
  };

  const renderDrawer = () => (
    <div class="esm-fav-drawer">
      <div class="esm-fav-handle" aria-hidden="true" />
      <div class="esm-fav-head">
        <div>
          <div class="esm-fav-title-row">
            <h2 class="esm-fav-heading" id="esm-fav-title">Meus Favoritos</h2>
            <span class="esm-fav-count tabular">{countLabel}</span>
          </div>
          <p class="esm-fav-ribbon">
            {profile
              ? (
                <>
                  <span>
                    {profile.name} · {formatPhoneMask(profile.phone)}
                  </span>
                  <button type="button" onClick={() => openGate(null)}>
                    Alterar
                  </button>
                </>
              )
              : (
                <button type="button" onClick={() => openGate(null)}>
                  Identificar minha lista
                </button>
              )}
          </p>
        </div>
        <button
          type="button"
          class="esm-fav-close"
          aria-label="Fechar favoritos"
          onClick={() => close()}
        >
          <CloseGlyph />
        </button>
      </div>

      <div class="esm-fav-body">
        {count === 0 && (
          <div class="esm-fav-empty">
            <span class="esm-fav-empty-icon">
              <HeartGlyph />
            </span>
            <p class="esm-fav-empty-title">Sua curadoria está vazia.</p>
            <p class="esm-fav-empty-desc">
              Toque no coração das peças que chamaram sua atenção para reunir
              suas escolhas aqui.
            </p>
            <a class="esm-fav-outline" href="/colecao" onClick={() => close()}>
              Explorar coleção
            </a>
          </div>
        )}
        {count > 0 && status === "loading" && ordered.length === 0 && (
          <p class="esm-fav-state" role="status">Carregando sua seleção…</p>
        )}
        {count > 0 && status === "error" && (
          <div class="esm-fav-state">
            <p>Não foi possível carregar seus favoritos agora.</p>
            <button
              type="button"
              class="esm-fav-outline"
              onClick={() => void load(readWishlistIds())}
            >
              Tentar novamente
            </button>
          </div>
        )}
        {ordered.length > 0 && (
          <ul class="esm-fav-list">{ordered.map(renderItem)}</ul>
        )}
      </div>

      {ordered.length > 0 && (
        <div class="esm-fav-footer">
          {shareHref && (
            <button
              type="button"
              class="esm-fav-primary"
              onClick={() => {
                shareFromDrawer.current = true;
                open("share");
              }}
            >
              <span>Enviar minha lista no WhatsApp</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
          {movable.length > 0 && (
            <button type="button" class="esm-fav-secondary" onClick={moveAll}>
              Mover todos para o carrinho
            </button>
          )}
        </div>
      )}
    </div>
  );

  const renderShare = () => (
    <div class="esm-fav-share">
      <div class="esm-fav-share-head">
        <h2 class="esm-fav-share-title" id="esm-fav-title">
          Sua seleção para o WhatsApp
        </h2>
        <button
          type="button"
          class="esm-fav-close"
          aria-label={shareFromDrawer.current
            ? "Voltar para a lista"
            : "Fechar"}
          onClick={() => shareFromDrawer.current ? open("drawer") : close()}
        >
          <CloseGlyph />
        </button>
      </div>
      {status === "loading" && (
        <p class="esm-fav-state" role="status">Carregando sua seleção…</p>
      )}
      {status === "error" && (
        <div class="esm-fav-state">
          <p>Não foi possível carregar seus favoritos agora.</p>
          <button
            type="button"
            class="esm-fav-outline"
            onClick={() => void load(readWishlistIds())}
          >
            Tentar novamente
          </button>
        </div>
      )}
      {status === "ready" && <pre class="esm-fav-share-text">{message}</pre>}
      <div class="esm-fav-share-foot">
        <button
          type="button"
          class="esm-fav-outline"
          onClick={copy}
          disabled={!shareHref}
        >
          {copied ? "Copiado ✓" : "Copiar"}
        </button>
        {shareHref && (
          <a
            class="esm-fav-primary"
            href={shareHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => close()}
          >
            Abrir WhatsApp →
          </a>
        )}
      </div>
    </div>
  );

  // Dentro do dialog, o aviso continua clicável durante a modalidade.
  const toastNode = (
    <div
      ref={toastRef}
      class={`esm-fav-toast${toast ? " is-visible" : ""}`}
      role="status"
      aria-live="polite"
      {...{ popover: "manual" }}
    >
      {toast && (
        <>
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                const run = toast.action?.run;
                setToast(null);
                run?.();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </>
      )}
    </div>
  );

  return (
    <>
      <dialog
        ref={dialogRef}
        class={`esm-fav-dialog${view ? ` is-${view}` : ""}${
          closing ? " is-closing" : ""
        }`}
        aria-labelledby="esm-fav-title"
        onCancel={(event) => {
          event.preventDefault();
          if (view === "share" && shareFromDrawer.current) open("drawer");
          else close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        {view === "gate" && renderGate()}
        {view === "drawer" && renderDrawer()}
        {view === "share" && renderShare()}
        {view && toastNode}
      </dialog>
      {!view && toastNode}
    </>
  );
}
