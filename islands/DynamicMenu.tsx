import {
  openFavorites,
  readWishlistIds,
  subscribeWishlist,
} from "../lib/esmera/wishlist.ts";
import { optimizePayloadMediaURL } from "../lib/esmera/mediaVariant.ts";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  MENU_NAVIGATION_REQUEST_EVENT,
  type MenuNavigationRequestDetail,
} from "../lib/esmera/navigationMotion.ts";
import type { NavigationNode } from "../lib/payload/navigation.ts";
import Arrow from "../components/esmera/Arrow.tsx";
import {
  displayLabel,
  stoneSwatch,
} from "../lib/esmera/collectionEditorial.ts";

type CreatePortal = typeof import("preact/compat").createPortal;
type MenuPhase = "closed" | "opening" | "open" | "closing";

export interface Props {
  items: NavigationNode[];
  whatsappHref?: string;
  instagramHref?: string;
  onMegaChange?: (open: boolean) => void;
  onDesktopHoverChange?: (hovered: boolean) => void;
}

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

const MEGA_EXIT_FALLBACK_MS = 180;
const DESKTOP_OPEN_INTENT_MS = 140;
const DESKTOP_CLOSE_GRACE_MS = 200;
const DRAWER_EXIT_FALLBACK_MS = 180;
const GIFT_HREF = "/colecao/presenteaveis";
const STONES_HREF = "/colecao/colecoes";

function Chevron({ direction = "right" }: { direction?: "left" | "right" }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16">
      <path
        d={direction === "right" ? "m9 5 7 7-7 7" : "m15 5-7 7 7 7"}
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="1.35"
      />
    </svg>
  );
}

function MenuGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <path
        d="M3 7.5h18M3 16.5h18"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.4"
      />
    </svg>
  );
}

function CloseGlyph() {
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

function HeartGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15">
      <path
        d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
        stroke-width="1.4"
      />
    </svg>
  );
}

function BagGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15">
      <path
        d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
        stroke-width="1.4"
      />
    </svg>
  );
}

/* Rótulos do menu principal trocados na exibição. "A Esméra" ao lado do
 * logo repetia o nome da marca; o cadastro pode continuar com o rótulo
 * antigo. */
const ROOT_LABELS: Record<string, string> = { "a esmera": "Sobre" };

function rootLabel(label: string): string {
  const key = label.normalize("NFD").replace(/\p{M}/gu, "")
    .trim().toLowerCase();
  return ROOT_LABELS[key] ?? label;
}

function filterByVisibility(
  items: NavigationNode[],
  mode: "desktop" | "mobile",
): NavigationNode[] {
  return items.flatMap((item) => {
    if (item.visibility !== "both" && item.visibility !== mode) return [];
    return [{
      ...item,
      children: filterByVisibility(item.children, mode),
    }];
  });
}

function openHeaderControl(selector: string) {
  const control = document.querySelector<HTMLButtonElement>(selector);
  control?.click();
}

function normalizedPath(value: string): string {
  if (!value) return "/";
  const path = value.split(/[?#]/, 1)[0] || "/";
  if (path === "/") return path;
  return path.replace(/\/+$/, "");
}

function isCurrentPath(href: string, pathname: string): boolean {
  if (!href || href.startsWith("#") || /^[a-z]+:/i.test(href)) return false;
  const target = normalizedPath(href);
  const current = normalizedPath(pathname);
  if (target === "/") return current === "/";
  return current === target || current.startsWith(`${target}/`);
}

export default function DynamicMenu(
  {
    items,
    whatsappHref = "",
    instagramHref: _instagramHref = "",
    onMegaChange,
    onDesktopHoverChange,
  }: Props,
) {
  const MEGA_ID = "esv-mega-panel";
  const [desktopOpen, setDesktopOpen] = useState<string | null>(null);
  const [megaPhase, setMegaPhase] = useState<MenuPhase>("closed");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [drawerPhase, setDrawerPhase] = useState<MenuPhase>("closed");
  const [path, setPath] = useState<string[]>([]);
  const [lastSubId, setLastSubId] = useState<string | null>(null);
  const [wishlistCount, setWishlistCount] = useState(0);
  useEffect(() => {
    const update = () => setWishlistCount(readWishlistIds().length);
    update();
    return subscribeWishlist(update);
  }, []);
  const [pathname, setPathname] = useState("");
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);
  const [createPortalFn, setCreatePortalFn] = useState<CreatePortal | null>(
    null,
  );

  const drawerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const activeTriggerRef = useRef<HTMLElement | null>(null);
  const closeTimer = useRef<ReturnType<typeof globalThis.setTimeout> | null>(
    null,
  );
  const openTimer = useRef<ReturnType<typeof globalThis.setTimeout> | null>(
    null,
  );
  const megaExitTimer = useRef<ReturnType<typeof globalThis.setTimeout> | null>(
    null,
  );
  const drawerExitTimer = useRef<
    ReturnType<typeof globalThis.setTimeout> | null
  >(
    null,
  );
  const megaAfterClose = useRef<(() => void) | null>(null);
  const drawerAfterClose = useRef<(() => void) | null>(null);

  const desktopItems = useMemo(
    () =>
      filterByVisibility(items, "desktop").map((item) => ({
        ...item,
        label: rootLabel(item.label),
      })),
    [items],
  );
  const mobileRootItems = useMemo(
    () =>
      filterByVisibility(items, "mobile").map((item) => ({
        ...item,
        label: rootLabel(item.label),
      })),
    [items],
  );
  const activeDesktop = useMemo(
    () => desktopItems.find((item) => item.id === desktopOpen) ?? null,
    [desktopItems, desktopOpen],
  );
  const megaMounted = Boolean(
    activeDesktop &&
      activeDesktop.children.length > 0 &&
      megaPhase !== "closed",
  );

  const cancelDesktopOpen = () => {
    if (openTimer.current) globalThis.clearTimeout(openTimer.current);
    openTimer.current = null;
  };

  const cancelDesktopClose = () => {
    if (closeTimer.current) globalThis.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };

  const cancelMegaExit = () => {
    if (megaExitTimer.current) globalThis.clearTimeout(megaExitTimer.current);
    megaExitTimer.current = null;
  };

  const finalizeDesktopClose = () => {
    cancelMegaExit();
    setMegaPhase("closed");
    setDesktopOpen(null);
    const afterClose = megaAfterClose.current;
    megaAfterClose.current = null;
    if (afterClose) globalThis.setTimeout(afterClose, 0);
  };

  const requestDesktopClose = (afterClose?: () => void) => {
    cancelDesktopOpen();
    cancelDesktopClose();
    if (afterClose) megaAfterClose.current = afterClose;

    if (!desktopOpen || megaPhase === "closed") {
      const callback = megaAfterClose.current;
      megaAfterClose.current = null;
      if (callback) globalThis.setTimeout(callback, 0);
      return;
    }

    if (megaPhase === "closing" || megaExitTimer.current) return;

    setMegaPhase("closing");
    megaExitTimer.current = globalThis.setTimeout(
      finalizeDesktopClose,
      MEGA_EXIT_FALLBACK_MS,
    );
  };

  const openDesktop = (id: string) => {
    cancelDesktopClose();
    cancelMegaExit();
    const wasMounted = megaPhase !== "closed" && desktopOpen !== null;
    setDesktopOpen(id);
    if (wasMounted) {
      setMegaPhase("open");
      return;
    }
    setMegaPhase("opening");
    requestAnimationFrame(() => setMegaPhase("open"));
  };

  const scheduleDesktopOpen = (id: string, pointerType: string) => {
    if (pointerType !== "mouse") return;
    cancelDesktopOpen();
    openTimer.current = globalThis.setTimeout(() => {
      openDesktop(id);
      openTimer.current = null;
    }, DESKTOP_OPEN_INTENT_MS);
  };

  const scheduleDesktopClose = () => {
    cancelDesktopClose();
    closeTimer.current = globalThis.setTimeout(() => {
      closeTimer.current = null;
      requestDesktopClose();
    }, DESKTOP_CLOSE_GRACE_MS);
  };

  const finalizeMobileClose = () => {
    if (drawerExitTimer.current) {
      globalThis.clearTimeout(drawerExitTimer.current);
      drawerExitTimer.current = null;
    }
    setDrawerPhase("closed");
    setMobileOpen(false);
    const afterClose = drawerAfterClose.current;
    drawerAfterClose.current = null;
    if (afterClose) globalThis.setTimeout(afterClose, 0);
  };

  const requestMobileClose = (afterClose?: () => void) => {
    if (afterClose) drawerAfterClose.current = afterClose;

    if (!mobileOpen || drawerPhase === "closed") {
      const callback = drawerAfterClose.current;
      drawerAfterClose.current = null;
      if (callback) globalThis.setTimeout(callback, 0);
      return;
    }

    if (drawerPhase === "closing" || drawerExitTimer.current) return;

    setDrawerPhase("closing");
    drawerExitTimer.current = globalThis.setTimeout(
      finalizeMobileClose,
      DRAWER_EXIT_FALLBACK_MS,
    );
  };

  const openMobile = () => {
    if (drawerExitTimer.current) {
      globalThis.clearTimeout(drawerExitTimer.current);
      drawerExitTimer.current = null;
    }
    drawerAfterClose.current = null;
    setPath([]);
    setWishlistCount(readWishlistIds().length);
    setMobileOpen(true);
    setDrawerPhase("opening");
    requestAnimationFrame(() => setDrawerPhase("open"));
  };

  useEffect(() => {
    const onNavigationRequest = (event: Event) => {
      const detail = (
        event as CustomEvent<Partial<MenuNavigationRequestDetail>>
      ).detail;
      const navigate = detail?.navigate;
      if (typeof navigate !== "function") return;

      if (mobileOpen && drawerPhase !== "closed") {
        requestMobileClose(navigate);
        return;
      }

      if (desktopOpen && megaPhase !== "closed") {
        requestDesktopClose(navigate);
        return;
      }

      navigate();
    };

    document.addEventListener(
      MENU_NAVIGATION_REQUEST_EVENT,
      onNavigationRequest,
    );
    return () =>
      document.removeEventListener(
        MENU_NAVIGATION_REQUEST_EVENT,
        onNavigationRequest,
      );
  }, [desktopOpen, megaPhase, mobileOpen, drawerPhase]);

  useEffect(() => {
    onMegaChange?.(megaMounted);
  }, [megaMounted, onMegaChange]);

  useEffect(() => () => onMegaChange?.(false), [onMegaChange]);

  useEffect(
    () => () => onDesktopHoverChange?.(false),
    [onDesktopHoverChange],
  );

  useEffect(() => {
    let active = true;
    const syncPath = () => setPathname(globalThis.location.pathname);
    syncPath();
    globalThis.addEventListener("popstate", syncPath);
    void import("preact/compat").then(({ createPortal }) => {
      if (!active) return;
      setCreatePortalFn(() => createPortal);
      setPortalRoot(document.body);
    });
    return () => {
      active = false;
      globalThis.removeEventListener("popstate", syncPath);
    };
  }, []);

  useEffect(() => () => {
    cancelDesktopOpen();
    cancelDesktopClose();
    cancelMegaExit();
    if (drawerExitTimer.current) {
      globalThis.clearTimeout(drawerExitTimer.current);
    }
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const scrollY = globalThis.scrollY;
    const body = document.body;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    body.style.overflow = "hidden";

    const drawer = drawerRef.current;
    const focusables = () =>
      Array.from(drawer?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])
        .filter((element) =>
          element.offsetParent !== null && !element.closest("[inert]")
        );
    const frame = requestAnimationFrame(() =>
      (focusables()[0] ?? drawerRef.current)?.focus()
    );
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        requestMobileClose();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = focusables();
      if (controls.length === 0) {
        event.preventDefault();
        drawerRef.current?.focus();
        return;
      }
      const first = controls[0];
      const last = controls[controls.length - 1];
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
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.width = previous.width;
      body.style.overflow = previous.overflow;
      globalThis.scrollTo({ top: scrollY, behavior: "auto" });
      triggerRef.current?.focus();
    };
  }, [mobileOpen]);

  useEffect(() => {
    const closeDesktop = (event: KeyboardEvent) => {
      if (!desktopOpen || event.key !== "Escape") return;
      event.preventDefault();
      requestDesktopClose();
      globalThis.setTimeout(
        () => activeTriggerRef.current?.focus(),
        MEGA_EXIT_FALLBACK_MS,
      );
    };
    globalThis.addEventListener("keydown", closeDesktop);
    return () => globalThis.removeEventListener("keydown", closeDesktop);
  }, [desktopOpen, megaPhase]);

  useEffect(() => {
    if (!desktopOpen) return;
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Node | null;
      const nav = document.querySelector(".esv-nav-v2-desktop");
      const mega = document.getElementById(MEGA_ID);
      if (target && (nav?.contains(target) || mega?.contains(target))) {
        cancelDesktopClose();
        return;
      }
      requestDesktopClose();
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [desktopOpen, megaPhase]);

  // Grupos com filhos viram colunas com título; itens soltos (as pedras de
  // Coleções) viram uma lista corrida em três colunas.
  const megaGroups =
    activeDesktop?.children.filter((group) => group.children.length > 0) ?? [];
  const megaLinks =
    activeDesktop?.children.filter((group) => group.children.length === 0) ??
      [];
  // Cartão editorial à direita: só aparece com imagem cadastrada no CMS.
  const megaHighlight = activeDesktop?.highlights[0];
  const megaFeature = megaHighlight
    ? {
      href: megaHighlight.href || activeDesktop?.href,
      external: megaHighlight.external,
      image: megaHighlight.image
        ? optimizePayloadMediaURL(megaHighlight.image, 800)
        : "",
      alt: megaHighlight.alt ?? "",
      title: megaHighlight.title,
    }
    : activeDesktop?.image
    ? {
      href: activeDesktop.href,
      external: false,
      image: optimizePayloadMediaURL(activeDesktop.image.url, 800),
      alt: activeDesktop.image.alt,
      title: activeDesktop.label,
    }
    : null;

  const mega = portalRoot && createPortalFn && megaMounted && activeDesktop
    ? createPortalFn(
      <>
        <div
          class={`esv-mega-backdrop${
            megaPhase === "closing" ? " is-closing" : ""
          }`}
          aria-hidden="true"
        />
        <div
          id={MEGA_ID}
          class={`esv-mega-v2${megaPhase === "closing" ? " is-closing" : ""}`}
          onPointerEnter={cancelDesktopClose}
          onPointerLeave={scheduleDesktopClose}
          onAnimationEnd={(event) => {
            if (
              megaPhase === "closing" &&
              event.currentTarget === event.target
            ) {
              finalizeDesktopClose();
            }
          }}
        >
          <div
            key={activeDesktop.id}
            class="esv-mega-v2-inner esv-mega-v2-content"
          >
            <div class="esv-mega-v2-body">
              <div class="esv-mega-v2-columns">
                {megaLinks.length > 0 && (
                  <div
                    class="esv-mega-v2-column esv-mega-v2-list"
                    style={`--mega-rows:${Math.ceil(megaLinks.length / 3)}`}
                  >
                    <p class="esv-mega-v2-eyebrow">{activeDesktop.label}</p>
                    <ul>
                      {megaLinks.map((link) => (
                        <li key={link.id}>
                          <a
                            href={link.href || undefined}
                            target={link.external ? "_blank" : undefined}
                            rel={link.external
                              ? "noopener noreferrer"
                              : undefined}
                          >
                            {link.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {megaGroups.map((group) => (
                  <div class="esv-mega-v2-column" key={group.id}>
                    <a
                      class="esv-mega-v2-column-title esv-mega-v2-eyebrow"
                      href={group.href || undefined}
                      target={group.external ? "_blank" : undefined}
                      rel={group.external ? "noopener noreferrer" : undefined}
                    >
                      {group.label}
                    </a>
                    {group.children.map((child) => (
                      <a
                        key={child.id}
                        href={child.href || undefined}
                        target={child.external ? "_blank" : undefined}
                        rel={child.external ? "noopener noreferrer" : undefined}
                      >
                        {child.label}
                      </a>
                    ))}
                  </div>
                ))}
              </div>
              {activeDesktop.href && (
                <a class="esv-mega-v2-all" href={activeDesktop.href}>
                  Ver tudo em {activeDesktop.label}
                  <span>
                    <Arrow size={13} direction="right" />
                  </span>
                </a>
              )}
            </div>
            {megaFeature && (
              <a
                class="esv-mega-v2-feature"
                href={megaFeature.href || undefined}
                target={megaFeature.external ? "_blank" : undefined}
                rel={megaFeature.external ? "noopener noreferrer" : undefined}
              >
                <span class="esv-mega-v2-feature-media">
                  {megaFeature.image && (
                    <img src={megaFeature.image} alt={megaFeature.alt} />
                  )}
                </span>
                <span class="esv-mega-v2-feature-caption">
                  {activeDesktop.label}
                </span>
                <strong>{megaFeature.title}</strong>
              </a>
            )}
          </div>
        </div>
      </>,
      portalRoot,
    )
    : null;

  const mobileTop = mobileRootItems.filter((item) =>
    normalizedPath(item.href) !== "/"
  );
  const giftNode =
    mobileTop.find((item) => normalizedPath(item.href) === GIFT_HREF) ?? null;
  const subId = path[0] ?? lastSubId;
  const subNode = subId
    ? mobileTop.find((item) => item.id === subId) ?? null
    : null;
  const subOpen = path.length > 0 && subNode !== null;

  const openSub = (id: string) => {
    setLastSubId(id);
    setPath([id]);
  };

  const currentAttr = (href: string, external = false) =>
    !external && isCurrentPath(href, pathname) ? "page" : undefined;

  const subLink = (node: NavigationNode, stone = false) => (
    <li key={node.id}>
      <a
        class="esm-menu-sublink"
        href={node.href || undefined}
        target={node.external ? "_blank" : undefined}
        rel={node.external ? "noopener noreferrer" : undefined}
        aria-current={currentAttr(node.href, node.external)}
        onClick={() => requestMobileClose()}
      >
        {stone
          ? (
            <span class="esm-menu-stone">
              <span
                class={`esm-menu-swatch is-${
                  stoneSwatch(node.href.split("/").pop() ?? "")
                }`}
                aria-hidden="true"
              />
              {displayLabel(node.label)}
            </span>
          )
          : <span>{displayLabel(node.label)}</span>}
      </a>
    </li>
  );

  const renderSubmenu = (node: NavigationNode) => {
    const isStones = normalizedPath(node.href) === STONES_HREF;
    const grouped = node.children.some((child) => child.children.length > 0);
    const singles = node.children.filter((child) =>
      child.children.length === 0
    );
    return (
      <>
        <h2 class="esm-menu-subtitle">{displayLabel(node.label)}</h2>
        {grouped
          ? (
            <>
              {node.children.filter((child) => child.children.length > 0)
                .map((group) => (
                  <div class="esm-menu-group" key={group.id}>
                    <a
                      class="esm-menu-eyebrow"
                      href={group.href || undefined}
                      aria-current={currentAttr(group.href, group.external)}
                      onClick={() => requestMobileClose()}
                    >
                      {displayLabel(group.label)}
                      <span aria-hidden="true">→</span>
                    </a>
                    <ul class="esm-menu-sublist">
                      {group.children.map((child) => subLink(child))}
                    </ul>
                  </div>
                ))}
              {singles.length > 0 && (
                <div class="esm-menu-group">
                  <p class="esm-menu-eyebrow is-static">Mais</p>
                  <ul class="esm-menu-sublist">
                    {singles.map((child) => subLink(child))}
                  </ul>
                </div>
              )}
            </>
          )
          : (
            <div class="esm-menu-group">
              {isStones && (
                <p class="esm-menu-eyebrow is-static">Por pedra natural</p>
              )}
              <ul class="esm-menu-sublist">
                {node.children.map((child) => subLink(child, isStones))}
              </ul>
            </div>
          )}
        {node.href && (
          <a
            class="esm-menu-all"
            href={node.href}
            onClick={() => requestMobileClose()}
          >
            {isStones
              ? "Explorar todas as pedras"
              : `Ver tudo em ${displayLabel(node.label)}`}
            <span aria-hidden="true">→</span>
          </a>
        )}
      </>
    );
  };

  const drawer = portalRoot && createPortalFn && mobileOpen
    ? createPortalFn(
      <div
        class={`esv-nav-v2-backdrop esm-menu-backdrop${
          drawerPhase === "closing" ? " is-closing" : ""
        }`}
        onClick={() => requestMobileClose()}
      >
        <aside
          ref={drawerRef}
          class="esv-nav-v2-drawer esm-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu principal"
          tabIndex={-1}
          onClick={(event) => event.stopPropagation()}
          onAnimationEnd={(event) => {
            if (
              drawerPhase === "closing" &&
              event.currentTarget === event.target
            ) {
              finalizeMobileClose();
            }
          }}
        >
          <div class="esm-menu-top">
            {subOpen && (
              <button
                type="button"
                class="esm-menu-back"
                onClick={() => setPath([])}
              >
                <Chevron direction="left" />
                <span>Voltar</span>
              </button>
            )}
            <button
              type="button"
              class="esm-menu-close"
              aria-label="Fechar menu"
              onClick={() => requestMobileClose()}
            >
              <CloseGlyph />
            </button>
          </div>

          <div class="esm-menu-viewport">
            <nav
              class={`esm-menu-pane is-level-1${subOpen ? " is-behind" : ""}`}
              aria-label="Categorias principais"
              inert={subOpen}
            >
              <ul class="esm-menu-primary">
                {mobileTop.map((item) => {
                  const isGift = item === giftNode;
                  const label = (
                    <span class="esm-menu-primary-label">
                      {displayLabel(item.label)}
                      {isGift && <span class="esm-menu-tag">Natal</span>}
                    </span>
                  );
                  return (
                    <li key={item.id}>
                      {item.children.length > 0
                        ? (
                          <button
                            type="button"
                            class="esm-menu-primary-row"
                            aria-haspopup="true"
                            onClick={() => openSub(item.id)}
                          >
                            {label}
                            <Chevron />
                          </button>
                        )
                        : (
                          <a
                            class="esm-menu-primary-row"
                            href={item.href || undefined}
                            target={item.external ? "_blank" : undefined}
                            rel={item.external
                              ? "noopener noreferrer"
                              : undefined}
                            aria-current={currentAttr(
                              item.href,
                              item.external,
                            )}
                            onClick={() => requestMobileClose()}
                          >
                            {label}
                          </a>
                        )}
                    </li>
                  );
                })}
              </ul>

              {giftNode && (
                <a
                  class="esm-menu-capsule"
                  href={giftNode.href}
                  onClick={() => requestMobileClose()}
                >
                  <span class="esm-menu-capsule-thumb">
                    <img
                      src="/presenteaveis-capa-menu.webp"
                      alt=""
                      width="384"
                      height="288"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span>
                    <span class="esm-menu-capsule-eyebrow">Edição Cápsula</span>
                    <span class="esm-menu-capsule-title">
                      Presentes de luz que permanecem.
                    </span>
                    <span class="esm-menu-capsule-cta">Explorar →</span>
                  </span>
                </a>
              )}
            </nav>

            <div
              class={`esm-menu-pane is-level-2${subOpen ? " is-active" : ""}`}
              inert={!subOpen}
            >
              {subNode && renderSubmenu(subNode)}
            </div>
          </div>

          <div class="esm-menu-footer">
            <div class="esm-menu-util">
              <a
                class="esm-menu-util-btn"
                href="/favoritos"
                aria-haspopup="dialog"
                data-menu-dialog
                onClick={(event) => {
                  event.preventDefault();
                  requestMobileClose(openFavorites);
                }}
              >
                <HeartGlyph />
                <span>
                  Favoritos
                  {wishlistCount > 0 && (
                    <span class="esm-menu-count">({wishlistCount})</span>
                  )}
                </span>
              </a>
              <button
                type="button"
                class="esm-menu-util-btn"
                onClick={() =>
                  requestMobileClose(() => openHeaderControl(".esv-cart-link"))}
              >
                <BagGlyph />
                <span>Carrinho</span>
              </button>
            </div>
            {whatsappHref && (
              <a
                class="esm-menu-whatsapp"
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                Atendimento via WhatsApp
              </a>
            )}
          </div>
        </aside>
      </div>,
      portalRoot,
    )
    : null;

  return (
    <>
      <div class="esv-nav-v2-root">
        <nav
          class="esv-nav-v2-desktop"
          aria-label="Navegação principal"
          onPointerEnter={(event) => {
            cancelDesktopClose();
            if (event.pointerType === "mouse") onDesktopHoverChange?.(true);
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") onDesktopHoverChange?.(false);
            scheduleDesktopClose();
          }}
        >
          {desktopItems.map((item) => (
            <a
              key={item.id}
              class="esv-nav-v2-root-link"
              href={item.href || undefined}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noopener noreferrer" : undefined}
              aria-haspopup={item.children.length > 0 ? "true" : undefined}
              aria-controls={item.children.length > 0 ? MEGA_ID : undefined}
              aria-expanded={item.children.length > 0
                ? desktopOpen === item.id && megaPhase !== "closing"
                : undefined}
              aria-current={!item.external && isCurrentPath(item.href, pathname)
                ? "page"
                : undefined}
              onPointerEnter={(event) => {
                cancelDesktopClose();
                if (item.children.length > 0) {
                  scheduleDesktopOpen(item.id, event.pointerType);
                } else {
                  cancelDesktopOpen();
                  scheduleDesktopClose();
                }
              }}
              onPointerLeave={cancelDesktopOpen}
              onFocus={(event) => {
                cancelDesktopOpen();
                activeTriggerRef.current = event.currentTarget;
                if (item.children.length > 0) openDesktop(item.id);
                else requestDesktopClose();
              }}
              onKeyDown={(event) => {
                if (
                  item.children.length === 0 ||
                  (event.key !== "ArrowDown" && event.key !== "Enter")
                ) return;
                event.preventDefault();
                activeTriggerRef.current = event.currentTarget;
                openDesktop(item.id);
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLElement>(`#${MEGA_ID} a[href]`)
                    ?.focus()
                );
              }}
            >
              {item.label}
              {item.children.length > 0 && (
                <svg
                  class="esv-nav-v2-caret"
                  viewBox="0 0 12 12"
                  aria-hidden="true"
                >
                  <path d="M2.5 4.5 6 8l3.5-3.5" />
                </svg>
              )}
            </a>
          ))}
        </nav>

        <button
          ref={triggerRef}
          class="esv-nav-v2-mobile-trigger"
          type="button"
          aria-label="Abrir menu"
          aria-expanded={mobileOpen && drawerPhase !== "closing"}
          onClick={openMobile}
        >
          <MenuGlyph />
        </button>
      </div>
      {mega}
      {drawer}
    </>
  );
}
