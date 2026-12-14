import {
  openFavorites,
  readWishlistIds,
  subscribeWishlist,
} from "../lib/esmera/wishlist.ts";
import { optimizePayloadMediaURL } from "../lib/esmera/mediaVariant.ts";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import DynamicMenu from "./DynamicMenu.tsx";
import type { HeaderVariant } from "../lib/esmera/shellData.ts";
import type { NavigationNode } from "../lib/payload/navigation.ts";
import type { EsmeraObject, EsmeraVariant } from "../lib/payload/types.ts";
import {
  coerceFramePersonalization,
  frameFinishLabel,
  type FramePersonalization,
  framePersonalizationKey,
  frameSizeLabel,
  isFramePersonalizationProduct,
  validateFramePersonalization,
} from "../lib/esmera/framePersonalization.ts";
import { buildInstallmentFromPriceCents } from "../lib/esmera/productCard.ts";
import { useMenuNavigationCoordinator } from "../lib/esmera/useMenuNavigationCoordinator.ts";

type Overlay = "search" | "enquiry" | null;
type OverlayPhase = "closed" | "opening" | "open" | "closing";
type HeaderSurface = "hero" | "solid" | "mega";
type CartItem = {
  product: EsmeraObject;
  quantity: number;
  variant?: EsmeraVariant;
  personalization?: FramePersonalization;
};
type StoredCartItem = {
  id: string;
  slug: string;
  title: string;
  image: string;
  alt: string;
  availability: EsmeraObject["availability"];
  priceMode: "fixed" | "inquiry";
  priceCents: number | null;
  formattedPrice: string;
  quantity: number;
  personalization?: FramePersonalization;
  variant?: {
    sku: string;
    label: string;
    priceMode: "fixed" | "inquiry";
    priceCents: number | null;
    formattedPrice: string;
  };
};

export interface Props {
  logo: string;
  enquiryLabel: string;
  whatsappHref: string;
  menu?: NavigationNode[];
  instagramHref?: string;
  variant?: HeaderVariant;
}

const CART_STORAGE_KEY = "esmera-cart-v2";
const OVERLAY_EXIT_FALLBACK_MS = 210;
const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

const emptyProduct = (item: StoredCartItem): EsmeraObject => ({
  id: item.id,
  slug: item.slug,
  code: "",
  title: item.title,
  image: item.image,
  alt: item.alt,
  gallery: [{
    url: item.image,
    alt: item.alt,
    key: "cart",
    role: "cover",
  }],
  availability: item.availability,
  attributes: [],
  priceMode: item.priceMode,
  priceCents: item.priceCents,
  formattedPrice: item.formattedPrice,
  isInquiry: item.priceMode === "inquiry",
  variants: [],
  seo: { title: "", description: "", noindex: false },
  price: item.formattedPrice,
});

const formatBRL = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    cents / 100,
  );

const cartItemKey = (item: CartItem) =>
  [
    item.product.id,
    item.variant?.sku ?? "base",
    framePersonalizationKey(item.personalization),
  ].join(":");

function checkoutHref(base: string, message: string) {
  if (!base) return "";
  try {
    const url = new URL(base);
    url.searchParams.set("text", message);
    return url.toString();
  } catch {
    return "";
  }
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19">
      <circle
        cx="10.5"
        cy="10.5"
        r="5.75"
        fill="none"
        stroke="currentColor"
        stroke-width="1.4"
      />
      <path
        d="m15 15 4.25 4.25"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.4"
      />
    </svg>
  );
}

function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19">
      <path
        d="M12 20.25 4.8 13a4.55 4.55 0 0 1 6.45-6.4L12 7.35l.75-.75A4.55 4.55 0 0 1 19.2 13Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <path
        d="M5.5 8.5h13l-1 11h-11l-1-11Z"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
        stroke-width="1.4"
      />
      <path
        d="M9 9V6.75a3 3 0 0 1 6 0V9"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.4"
      />
    </svg>
  );
}

/** Termos que existem no catálogo, sugeridos com a busca vazia. */
const SEARCH_SUGGESTIONS = [
  "Rocha de esmeralda",
  "Bege Bahia",
  "Serpentinita",
  "Kit lavabo",
  "Escultura",
  "Bandeja",
];

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <path
        d="M5 5l14 14M19 5 5 19"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.35"
      />
    </svg>
  );
}

/** Barras fixas que acompanham a header quando ela recolhe. */
const HEADER_FOLLOWERS = [
  ".esv-collection-bar",
  ".esm-collection .utility-bar",
  ".esm-gift .chapter-nav-bar",
  ".esm-editorial .purchase-panel",
  ".esv-privacy-nav",
].join(", ");
/** Mesmos tempos e curvas de `.esv-header` em shell.css. */
const HEADER_HIDE_TIMING: KeyframeAnimationOptions = {
  duration: 380,
  easing: "cubic-bezier(.55, 0, .8, .2)",
};
const HEADER_SHOW_TIMING: KeyframeAnimationOptions = {
  duration: 560,
  easing: "cubic-bezier(.16, 1, .3, 1)",
};

export default function EsmeraHeader({
  logo,
  enquiryLabel,
  whatsappHref,
  menu = [],
  instagramHref = "",
  variant = "solid",
}: Props) {
  useMenuNavigationCoordinator();
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [overlayPhase, setOverlayPhase] = useState<OverlayPhase>("closed");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [lastRemoved, setLastRemoved] = useState<
    { item: CartItem; index: number } | null
  >(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<EsmeraObject[]>([]);
  const [searchState, setSearchState] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [isScrolled, setIsScrolled] = useState(false);
  const [isRetracted, setIsRetracted] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const keepHeaderRef = useRef(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [desktopMenuHovered, setDesktopMenuHovered] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const overlayExitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overlayAfterClose = useRef<(() => void) | null>(null);
  const overlayHandoffRef = useRef(false);

  const clearOverlayExit = () => {
    if (overlayExitTimer.current !== null) {
      globalThis.clearTimeout(overlayExitTimer.current);
      overlayExitTimer.current = null;
    }
  };

  const finalizeOverlayClose = () => {
    clearOverlayExit();
    setOverlayPhase("closed");
    setOverlay(null);
    const afterClose = overlayAfterClose.current;
    overlayAfterClose.current = null;
    if (afterClose) globalThis.setTimeout(afterClose, 0);
  };

  const closeAll = (afterClose?: () => void) => {
    if (!overlay || overlayPhase === "closing") return;
    overlayAfterClose.current = afterClose ?? null;
    setOverlayPhase("closing");
    overlayExitTimer.current = globalThis.setTimeout(
      finalizeOverlayClose,
      OVERLAY_EXIT_FALLBACK_MS,
    );
  };

  const openOverlay = (next: Exclude<Overlay, null>, trigger?: HTMLElement) => {
    clearOverlayExit();
    overlayAfterClose.current = null;
    if (trigger) lastTriggerRef.current = trigger;
    setOverlay(next);
    setOverlayPhase("opening");
    requestAnimationFrame(() => setOverlayPhase("open"));
  };

  const addToCart = (
    product: EsmeraObject,
    variant?: EsmeraVariant,
    personalization?: FramePersonalization,
    quantity = 1,
  ) => {
    const amount = Math.max(1, Math.min(99, Math.floor(quantity) || 1));
    const key = [
      product.id,
      variant?.sku ?? "base",
      framePersonalizationKey(personalization),
    ].join(":");
    setCart((current) => {
      const existing = current.find((item) => cartItemKey(item) === key);
      if (!existing) {
        return [
          ...current,
          { product, variant, personalization, quantity: amount },
        ];
      }
      return current.map((item) =>
        cartItemKey(item) === key
          ? { ...item, quantity: item.quantity + amount }
          : item
      );
    });
  };

  useEffect(() => () => clearOverlayExit(), []);

  useEffect(() => {
    const updateWishlistCount = () =>
      setWishlistCount(readWishlistIds().length);
    updateWishlistCount();
    return subscribeWishlist(updateWishlistCount);
  }, []);

  useEffect(() => {
    let frame = 0;
    let lastY = Math.max(0, globalThis.scrollY || 0);
    const update = () => {
      frame = 0;
      if (document.body.style.position === "fixed") return;
      const y = Math.max(0, globalThis.scrollY || 0);
      setIsScrolled((previous) => previous ? y > 8 : y > 24);
      // Padrão das casas de luxo: rolar para baixo recolhe a header,
      // qualquer gesto para cima a traz de volta.
      const delta = y - lastY;
      const header = headerRef.current;
      const limit = header ? header.offsetHeight : 0;
      if (y <= limit || keepHeaderRef.current) {
        lastY = y;
        setIsRetracted(false);
        return;
      }
      if (Math.abs(delta) < 8) return;
      lastY = y;
      setIsRetracted(delta > 0 && !header?.contains(document.activeElement));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    globalThis.addEventListener("scroll", schedule, { passive: true });
    globalThis.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      globalThis.removeEventListener("scroll", schedule);
      globalThis.removeEventListener("resize", schedule);
    };
  }, []);

  useEffect(() => {
    if (!overlay || overlayPhase === "closing") return;
    const body = document.body;
    const root = document.documentElement;
    const handoff = overlayHandoffRef.current;
    overlayHandoffRef.current = false;
    const lockedScrollY = Math.abs(Number.parseInt(body.style.top || "0", 10));
    const scrollY = handoff ? lockedScrollY : globalThis.scrollY || 0;
    const previous = {
      position: handoff ? "" : body.style.position,
      top: handoff ? "" : body.style.top,
      left: handoff ? "" : body.style.left,
      right: handoff ? "" : body.style.right,
      width: handoff ? "" : body.style.width,
      overflow: handoff ? "" : body.style.overflow,
    };

    root.classList.add("esv-overlay-active");
    body.classList.add("esv-overlay-open");
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";

    const dialog = panelRef.current;
    const focusables = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? [],
      ).filter((element) =>
        !element.hasAttribute("disabled") && element.offsetParent !== null
      );
    const frame = requestAnimationFrame(() => {
      const preferred = dialog?.querySelector<HTMLElement>("[data-autofocus]");
      (preferred ?? focusables()[0])?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeAll();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    globalThis.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      globalThis.removeEventListener("keydown", onKeyDown);
      root.classList.remove("esv-overlay-active");
      body.classList.remove("esv-overlay-open");
      if (root.classList.contains("esv-product-modal-active")) return;
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.left = previous.left;
      body.style.right = previous.right;
      body.style.width = previous.width;
      body.style.overflow = previous.overflow;
      globalThis.scrollTo({ top: scrollY, left: 0, behavior: "auto" });
      globalThis.setTimeout(() => lastTriggerRef.current?.focus(), 0);
    };
  }, [overlay, overlayPhase]);

  useEffect(() => {
    if (overlay !== "search" || overlayPhase === "closing") return;
    const frame = requestAnimationFrame(() => searchInput.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [overlay, overlayPhase]);

  useEffect(() => {
    try {
      const raw = globalThis.localStorage?.getItem(CART_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) as StoredCartItem[] : [];
      if (Array.isArray(parsed)) {
        setCart(
          parsed.filter((item) => item.id && item.quantity > 0).map((item) => ({
            product: emptyProduct(item),
            quantity: item.quantity,
            personalization: coerceFramePersonalization(item.personalization),
            variant: item.variant
              ? {
                ...item.variant,
                isInquiry: item.variant.priceMode === "inquiry",
                disabled: false,
                mediaKeys: [],
              }
              : undefined,
          })),
        );
      }
    } catch {
      // Storage is optional progressive enhancement.
    } finally {
      setCartReady(true);
    }
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    const stored: StoredCartItem[] = cart.map((
      { product, quantity, variant, personalization },
    ) => ({
      id: product.id,
      slug: product.slug,
      title: product.title,
      image: product.image,
      alt: product.alt,
      availability: product.availability,
      priceMode: product.priceMode,
      priceCents: product.priceCents,
      formattedPrice: product.formattedPrice,
      quantity,
      personalization,
      variant: variant
        ? {
          sku: variant.sku,
          label: variant.label,
          priceMode: variant.priceMode,
          priceCents: variant.priceCents,
          formattedPrice: variant.formattedPrice,
        }
        : undefined,
    }));
    try {
      globalThis.localStorage?.setItem(
        CART_STORAGE_KEY,
        JSON.stringify(stored),
      );
    } catch {
      // Ignore quota/privacy errors.
    }
    globalThis.dispatchEvent(
      new CustomEvent("esmera:bag-sync", {
        detail: { ids: cart.map((item) => item.product.id) },
      }),
    );
  }, [cart, cartReady]);

  useEffect(() => {
    requestRef.current?.abort();
    if (overlay !== "search" || overlayPhase === "closing") return;
    const normalized = query.trim();
    if (normalized.length < 2) {
      setResults([]);
      setSearchState("idle");
      return;
    }
    const controller = new AbortController();
    requestRef.current = controller;
    const timer = globalThis.setTimeout(async () => {
      setSearchState("loading");
      try {
        const response = await fetch(
          `/api/esmera-search?q=${encodeURIComponent(normalized)}`,
          {
            signal: controller.signal,
            headers: { accept: "application/json" },
          },
        );
        if (!response.ok) throw new Error("search failed");
        const data = await response.json() as { items?: EsmeraObject[] };
        setResults(Array.isArray(data.items) ? data.items.slice(0, 8) : []);
        setSearchState("ready");
      } catch {
        if (!controller.signal.aborted) setSearchState("error");
      }
    }, 220);
    return () => {
      globalThis.clearTimeout(timer);
      controller.abort();
    };
  }, [query, overlay, overlayPhase]);

  useEffect(() => {
    const add = (event: Event) => {
      const detail = (event as CustomEvent<{
        product?: EsmeraObject;
        variant?: EsmeraVariant;
        deferOpen?: boolean;
        onAdded?: () => void;
        personalization?: unknown;
        trigger?: HTMLElement;
        handoff?: boolean;
        /** Quantidade escolhida no modal da peça; padrão 1. */
        quantity?: number;
      }>).detail;
      const product = detail?.product;
      if (!product || product.availability === "archive") return;

      const personalization = coerceFramePersonalization(
        detail?.personalization,
      );
      if (
        isFramePersonalizationProduct(product) &&
        (!personalization || validateFramePersonalization(personalization))
      ) {
        if (detail?.deferOpen) return;
        globalThis.dispatchEvent(
          new CustomEvent("esmera:open-product", {
            detail: {
              product,
              trigger: detail?.trigger,
              handoff: Boolean(detail?.handoff),
            },
          }),
        );
        return;
      }

      addToCart(
        product,
        product.variants.find((variant) =>
          variant.sku === detail?.variant?.sku && !variant.disabled
        ) ?? product.variants.find((variant) => !variant.disabled),
        personalization,
        detail?.quantity,
      );
      if (typeof detail?.onAdded === "function") detail.onAdded();
      if (!detail?.deferOpen) {
        overlayHandoffRef.current = Boolean(detail?.handoff);
        openOverlay("enquiry");
      }
    };
    const openBag = (event: Event) =>
      openOverlay(
        "enquiry",
        (event as CustomEvent<{ trigger?: HTMLElement }>).detail?.trigger,
      );
    globalThis.addEventListener("esmera:add-to-enquiry", add);
    globalThis.addEventListener("esmera:open-bag", openBag);
    return () => {
      globalThis.removeEventListener("esmera:add-to-enquiry", add);
      globalThis.removeEventListener("esmera:open-bag", openBag);
    };
  }, []);

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce(
    (total, item) =>
      total +
      ((item.variant?.priceCents ?? item.product.priceCents) ?? 0) *
        item.quantity,
    0,
  );
  const hasInquiry = cart.some((item) =>
    (item.variant?.priceMode ?? item.product.priceMode) === "inquiry"
  );
  const message = [
    "Olá, gostaria de finalizar este carrinho Esméra:",
    ...cart.map(({ product, quantity, variant, personalization }) => {
      const lines = [
        `${quantity}x ${product.title}${
          variant ? ` — ${variant.label}` : ""
        } — ${variant?.formattedPrice ?? product.formattedPrice}`,
      ];
      if (personalization) {
        lines.push(
          `Personalização: ${frameSizeLabel(personalization.size)} · ${
            frameFinishLabel(personalization.finish)
          } · ${
            personalization.mode === "custom"
              ? "frase personalizada"
              : "frase pronta"
          }`,
          `Texto: “${personalization.text}”`,
        );
      }
      return lines.join("\n   ");
    }),
    subtotal > 0 ? `Subtotal estimado: ${formatBRL(subtotal)}` : "",
    hasInquiry ? "Itens sob consulta serão confirmados pela curadoria." : "",
  ].filter(Boolean).join("\n");
  const sendHref = checkoutHref(whatsappHref, message);
  const installment = buildInstallmentFromPriceCents(subtotal);
  const subtotalInstallment = installment
    ? `${installment.prefix}${installment.emphasis}${installment.suffix}`
    : "";

  const clearUndo = () => {
    if (undoTimer.current !== null) {
      globalThis.clearTimeout(undoTimer.current);
      undoTimer.current = null;
    }
  };

  const removeFromCart = (key: string) => {
    const index = cart.findIndex((candidate) => cartItemKey(candidate) === key);
    if (index < 0) return;
    clearUndo();
    setLastRemoved({ item: cart[index], index });
    setCart((current) =>
      current.filter((candidate) => cartItemKey(candidate) !== key)
    );
    undoTimer.current = globalThis.setTimeout(() => {
      undoTimer.current = null;
      setLastRemoved(null);
    }, 4200);
  };

  const undoRemove = () => {
    if (!lastRemoved) return;
    clearUndo();
    const { item, index } = lastRemoved;
    setCart((current) => {
      const next = [...current];
      next.splice(Math.min(index, next.length), 0, item);
      return next;
    });
    setLastRemoved(null);
  };
  const headerSurface: HeaderSurface = megaOpen || desktopMenuHovered
    ? "mega"
    : variant === "solid" || isScrolled
    ? "solid"
    : "hero";
  const isSolid = headerSurface !== "hero";

  useEffect(() => {
    keepHeaderRef.current = megaOpen || desktopMenuHovered;
    if (keepHeaderRef.current) setIsRetracted(false);
  }, [megaOpen, desktopMenuHovered]);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const reveal = () => setIsRetracted(false);
    header.addEventListener("focusin", reveal);
    return () => header.removeEventListener("focusin", reveal);
  }, []);

  // As barras fixas que encostam na header (filtros da coleção, capítulos dos
  // presenteáveis, coluna de compra) trocam de `top` no mesmo quadro em que a
  // header recolhe, e o deslocamento é animado com transform (FLIP), no mesmo
  // tempo e curva da header. Assim as duas andam juntas, na GPU, e uma barra
  // que ainda não está presa no topo não se mexe.
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("esv-header-retracted") === isRetracted) {
      return;
    }
    const followers = Array.from(
      document.querySelectorAll<HTMLElement>(HEADER_FOLLOWERS),
    );
    const before = followers.map((el) => el.getBoundingClientRect().top);
    for (const el of followers) {
      for (const animation of el.getAnimations()) animation.cancel();
    }
    root.classList.toggle("esv-header-retracted", isRetracted);
    if (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    followers.forEach((el, index) => {
      const delta = before[index] - el.getBoundingClientRect().top;
      if (Math.abs(delta) < 0.5) return;
      el.animate(
        [
          { transform: `translate3d(0, ${delta}px, 0)` },
          { transform: "translate3d(0, 0, 0)" },
        ],
        isRetracted ? HEADER_HIDE_TIMING : HEADER_SHOW_TIMING,
      );
    });
  }, [isRetracted]);
  const overlayTitle = overlay === "search" ? "Buscar" : "Carrinho";

  useEffect(() => {
    const themeColor = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (!themeColor) return;
    themeColor.content = headerSurface === "hero" ? "#1B1A17" : "#F4F1EA";
  }, [headerSurface]);

  const openSearchProduct = (product: EsmeraObject) => {
    const trigger = document.querySelector<HTMLElement>(".esv-search-trigger");
    closeAll();
    globalThis.dispatchEvent(
      new CustomEvent("esmera:open-product", {
        detail: { product, trigger: trigger ?? undefined, handoff: true },
      }),
    );
  };

  return (
    <>
      <header
        ref={headerRef}
        class={`esv-header${isSolid ? " is-solid" : ""}${
          isRetracted ? " is-retracted" : ""
        }${megaOpen ? " is-mega-open" : ""}`}
        data-header-variant={variant}
        data-header-state={isSolid ? "solid" : "transparent"}
        data-header-surface={headerSurface}
      >
        <a class="esv-wordmark" aria-label={`${logo} — início`} href="/">
          <img
            class="esv-brand-image esv-header-logo-image"
            src="/esmera-wordmark.png"
            alt=""
            width="1222"
            height="288"
            loading="eager"
            decoding="async"
            style={isSolid ? undefined : "filter:brightness(0) invert(1)"}
          />
        </a>
        <DynamicMenu
          items={menu}
          whatsappHref={whatsappHref}
          instagramHref={instagramHref}
          onMegaChange={setMegaOpen}
          onDesktopHoverChange={setDesktopMenuHovered}
        />
        <div class="esv-header-actions">
          <button
            class="esv-header-icon esv-search-trigger"
            type="button"
            aria-label="Buscar objetos"
            aria-expanded={overlay === "search" && overlayPhase !== "closing"}
            onClick={(event) => openOverlay("search", event.currentTarget)}
          >
            <SearchIcon />
            <span class="esv-header-text" aria-hidden="true">Buscar</span>
          </button>
          <a
            class="esv-header-icon esv-wishlist-header-link"
            href="/favoritos"
            aria-haspopup="dialog"
            onClick={(event) => {
              // A gaveta "Meus Favoritos" abre no lugar; /favoritos fica
              // como página para quem chega sem JavaScript.
              event.preventDefault();
              openFavorites();
            }}
            aria-label={wishlistCount > 0
              ? `Meus favoritos, ${wishlistCount} ${
                wishlistCount === 1 ? "peça" : "peças"
              }`
              : "Meus favoritos"}
            title="Meus favoritos"
          >
            <HeartIcon filled={wishlistCount > 0} />
            <span class="esv-header-text" aria-hidden="true">Favoritos</span>
            {wishlistCount > 0 && (
              <sup key={wishlistCount} aria-live="polite">{wishlistCount}</sup>
            )}
          </a>
          <button
            class="esv-enquiry-link esv-cart-link"
            type="button"
            aria-label={`${enquiryLabel}, ${cartCount} itens`}
            aria-expanded={overlay === "enquiry" && overlayPhase !== "closing"}
            onClick={(event) => openOverlay("enquiry", event.currentTarget)}
          >
            <span class="esv-cart-label">{enquiryLabel}</span>
            <span class="esv-cart-icon">
              <BagIcon />
            </span>
            <sup key={cartCount} aria-live="polite">{cartCount}</sup>
          </button>
        </div>
      </header>

      {overlay && (
        <div
          class={`esv-header-overlay esv-header-overlay-${overlay}${
            overlayPhase === "closing" ? " is-closing" : ""
          }`}
          role="presentation"
          data-phase={overlayPhase}
          onClick={() => closeAll()}
        >
          <aside
            ref={panelRef}
            class={`esv-header-panel esv-header-panel-${overlay}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="esv-overlay-title"
            onClick={(event) => event.stopPropagation()}
            onAnimationEnd={(event) => {
              if (
                overlayPhase === "closing" &&
                event.currentTarget === event.target
              ) {
                finalizeOverlayClose();
              }
            }}
          >
            {/* Protótipo: título simples à esquerda, "Fechar" em texto. */}
            <div class="esv-panel-header">
              <h2 id="esv-overlay-title" class="esv-panel-title">
                {overlayTitle}
                {overlay === "enquiry" && cartCount > 0 && (
                  <span class="esv-panel-count">
                    {cartCount === 1 ? "1 peça" : `${cartCount} peças`}
                  </span>
                )}
              </h2>
              <button
                class="esv-panel-close"
                type="button"
                aria-label={`Fechar ${overlayTitle.toLowerCase()}`}
                onClick={() => closeAll()}
              >
                <span aria-hidden="true">Fechar</span>
                <CloseIcon />
              </button>
            </div>

            {overlay === "search" && (
              <div class="esv-header-search" role="search">
                <label class="esv-sr-only" for="esv-search-input">
                  Buscar por nome, código ou material
                </label>
                <div class="esv-search-field">
                  <SearchIcon />
                  <input
                    ref={searchInput}
                    id="esv-search-input"
                    value={query}
                    onInput={(event) =>
                      setQuery(event.currentTarget.value)}
                    autocomplete="off"
                    inputmode="search"
                    placeholder="O que você procura?"
                    data-autofocus="true"
                  />
                  {query && (
                    <button
                      type="button"
                      aria-label="Limpar busca"
                      onClick={() => setQuery("")}
                    >
                      Limpar
                    </button>
                  )}
                </div>
                <div class="esv-search-status" aria-live="polite">
                  {searchState === "loading" && <p>Buscando…</p>}
                  {searchState === "error" && (
                    <p role="alert">Não foi possível buscar agora.</p>
                  )}
                  {searchState === "idle" && query.trim().length > 0 && (
                    <p>Digite ao menos dois caracteres.</p>
                  )}
                  {searchState === "ready" && results.length > 0 && (
                    <p class="esv-search-summary">
                      <span>Peças para “{query.trim()}”</span>
                      <a
                        href={`/colecao?q=${encodeURIComponent(query.trim())}`}
                      >
                        Ver todos os resultados
                      </a>
                    </p>
                  )}
                </div>
                {query.trim().length === 0 && (
                  <div class="esv-search-suggestions">
                    <span>Mais procurados</span>
                    {SEARCH_SUGGESTIONS.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQuery(term)}
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                )}
                <div class="esv-search-results">
                  {results.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openSearchProduct(item)}
                    >
                      <img
                        src={optimizePayloadMediaURL(item.image, 480)}
                        alt=""
                        width="240"
                        height="300"
                      />
                      <span>
                        <strong>{item.title}</strong>
                        <em>{item.formattedPrice}</em>
                      </span>
                    </button>
                  ))}
                  {searchState === "ready" && results.length === 0 && (
                    <p class="esv-search-empty">Nenhum objeto encontrado.</p>
                  )}
                </div>
              </div>
            )}

            {overlay === "enquiry" && (
              <div class="esv-enquiry-panel esv-cart-panel esm-bag">
                <div class="esm-bag-scroll">
                  {cart.length === 0
                    ? (
                      <div class="esv-cart-empty esm-bag-empty">
                        <div class="esm-bag-empty-icon" aria-hidden="true">
                          <BagIcon />
                        </div>
                        <p class="esm-bag-empty-title">
                          Seu carrinho está vazio.
                        </p>
                        <a class="esm-bag-outline" href="/colecao">
                          Explorar coleção
                        </a>
                      </div>
                    )
                    : (
                      <div class="esv-enquiry-list esv-cart-list">
                        {cart.map((item) => {
                          const key = cartItemKey(item);
                          const unitCents = item.variant?.priceCents ??
                            item.product.priceCents;
                          const unitLabel = item.variant?.formattedPrice ??
                            item.product.formattedPrice;
                          const lineLabel = typeof unitCents === "number" &&
                              unitCents > 0
                            ? formatBRL(unitCents * item.quantity)
                            : unitLabel;
                          const meta = [
                            item.variant?.label,
                            item.personalization
                              ? `${
                                frameSizeLabel(item.personalization.size)
                              } · ${
                                frameFinishLabel(item.personalization.finish)
                              }`
                              : null,
                          ].filter(Boolean).join(" · ");
                          return (
                            <div class="esv-cart-item" key={key}>
                              <a
                                class="esv-cart-item-media"
                                href={`/produto/${item.product.slug}`}
                              >
                                <img
                                  src={optimizePayloadMediaURL(
                                    item.product.image,
                                    480,
                                  )}
                                  alt=""
                                  width="100"
                                  height="75"
                                />
                              </a>
                              <div class="esm-bag-item-body">
                                <div class="esm-bag-item-top">
                                  <p class="esm-bag-item-name">
                                    {item.product.title}
                                  </p>
                                  <button
                                    class="esv-cart-remove"
                                    type="button"
                                    aria-label={`Remover ${item.product.title}`}
                                    onClick={() => removeFromCart(key)}
                                  >
                                    Remover
                                  </button>
                                </div>
                                {meta && (
                                  <p class="esm-bag-item-meta">{meta}</p>
                                )}
                                {item.personalization && (
                                  <div class="esv-cart-personalization esm-bag-custom">
                                    <span class="esm-bag-custom-label">
                                      {item.personalization.mode === "custom"
                                        ? "Frase personalizada"
                                        : "Frase pronta"}
                                    </span>
                                    <span class="esm-bag-custom-text">
                                      “{item.personalization.text}”
                                    </span>
                                  </div>
                                )}
                                <div class="esm-bag-item-bottom">
                                  <div
                                    class="esv-cart-quantity"
                                    aria-label="Quantidade"
                                  >
                                    <button
                                      type="button"
                                      aria-label={`Diminuir quantidade de ${item.product.title}`}
                                      disabled={item.quantity <= 1}
                                      onClick={() =>
                                        setCart((current) =>
                                          current.map((candidate) =>
                                            cartItemKey(candidate) === key
                                              ? {
                                                ...candidate,
                                                quantity: Math.max(
                                                  1,
                                                  candidate.quantity - 1,
                                                ),
                                              }
                                              : candidate
                                          )
                                        )}
                                    >
                                      −
                                    </button>
                                    <span>{item.quantity}</span>
                                    <button
                                      type="button"
                                      aria-label={`Aumentar quantidade de ${item.product.title}`}
                                      onClick={() =>
                                        setCart((current) =>
                                          current.map((candidate) =>
                                            cartItemKey(candidate) === key
                                              ? {
                                                ...candidate,
                                                quantity: candidate.quantity +
                                                  1,
                                              }
                                              : candidate
                                          )
                                        )}
                                    >
                                      +
                                    </button>
                                  </div>
                                  <em class="esv-cart-item-price esm-bag-item-price">
                                    {lineLabel}
                                    {item.quantity > 1 && unitLabel && (
                                      <small>{unitLabel} cada</small>
                                    )}
                                  </em>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                </div>

                {cart.length > 0 && (
                  <div class="esv-cart-summary esm-bag-footer">
                    {subtotal > 0 && (
                      <div class="esm-bag-subtotal">
                        <span class="esm-bag-subtotal-label">Subtotal</span>
                        <div>
                          <div class="esm-bag-subtotal-value">
                            {formatBRL(subtotal)}
                          </div>
                          {subtotalInstallment && (
                            <div class="esm-bag-installments">
                              {subtotalInstallment}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {sendHref
                      ? (
                        <a
                          class="esv-enquiry-send esv-cart-checkout"
                          href={sendHref}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Finalizar pelo WhatsApp
                          <span aria-hidden="true">→</span>
                        </a>
                      )
                      : (
                        <p class="esv-cart-channel-unavailable">
                          Canal de atendimento temporariamente indisponível.
                        </p>
                      )}
                    <p class="esm-bag-micro">
                      A disponibilidade e os detalhes finais são confirmados
                      pela curadoria.
                    </p>
                  </div>
                )}

                {lastRemoved && (
                  <div class="esm-bag-toast" role="status">
                    <span>“{lastRemoved.item.product.title}” removido</span>
                    <button type="button" onClick={undoRemove}>
                      Desfazer
                    </button>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
