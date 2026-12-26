// deno-lint-ignore-file react-no-danger -- Only the local reference template and escaped CMS fields are rendered as HTML.
import {
  isFavorite,
  subscribeWishlist,
  toggleFavorite,
} from "../lib/esmera/wishlist.ts";
import { useEffect, useRef, useState } from "preact/hooks";
import CollectionProductCard from "../components/esmera/CollectionProductCard.tsx";
import { useWhatsAppClearance } from "../lib/esmera/useWhatsAppClearance.ts";
import { repeatedTitleDetails } from "../lib/esmera/titleDetails.ts";
import type { EsmeraObject } from "../lib/payload/types.ts";
import {
  type FramePersonalization,
  framePhraseOptions,
  frameSizeLabel,
  isFramePersonalizationProduct,
  maxFrameTextLength,
  validateFramePersonalization,
} from "../lib/esmera/framePersonalization.ts";
import {
  changeQuickBuyMode,
  changeQuickBuyText,
  changeQuickBuyVariant,
  createQuickBuyDraft,
  productDimensions,
  type QuickBuyDraft,
  requestCartAdd,
} from "../lib/esmera/quickBuy.ts";
import { getAvailabilityMeta } from "../components/esmera/availability.ts";
import { buildInstallmentFromPriceCents } from "../lib/esmera/productCard.ts";

interface Props {
  product: EsmeraObject;
  related: EsmeraObject[];
  markup: string;
}
const photoURL = (p: EsmeraObject) =>
  p.gallery[0]?.fullUrl || p.gallery[0]?.url || p.image;
const installmentText = (cents: number | null | undefined) => {
  const installment = buildInstallmentFromPriceCents(cents);
  return installment
    ? `${installment.prefix}${installment.emphasis}${installment.suffix}`
    : "";
};
const focusables = (root: HTMLElement) =>
  Array.from(
    root.querySelectorAll<HTMLElement>(
      'a[href],button:not([disabled]),select,textarea,input,[tabindex="0"]',
    ),
  ).filter((el) => el.getClientRects().length > 0);
const pause = (ms: number) =>
  new Promise<void>((resolve) => globalThis.setTimeout(resolve, ms));

export default function EditorialProduct({ product, related, markup }: Props) {
  const content = useRef<HTMLDivElement>(null);
  const relatedGrid = useRef<HTMLDivElement>(null);
  useWhatsAppClearance(relatedGrid);
  const relatedItems = related.filter((p) => p.id !== product.id).slice(0, 4);
  const relatedDetails = repeatedTitleDetails(relatedItems);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const drafts = useRef(new Map<string, QuickBuyDraft>());
  const busy = useRef(false);
  const handingOff = useRef(false);
  const alive = useRef(true);
  const dragStart = useRef<number | null>(null);
  const [active, setActive] = useState<EsmeraObject | null>(null);
  const [draft, setDraft] = useState<QuickBuyDraft>(() =>
    createQuickBuyDraft(product)
  );
  const [phase, setPhase] = useState("open");
  const [status, setStatus] = useState<"idle" | "adding" | "added">("idle");
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [toast, setToast] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [viewport, setViewport] = useState<
    { height: number; top: number } | null
  >(null);
  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const close = async (handoff = false) => {
    if (busy.current && status !== "added") return;
    handingOff.current = handoff;
    setDrag(0);
    setPhase("closing");
    await pause(reducedMotion() ? 0 : 340);
    if (alive.current) {
      setActive(null);
      setLightbox(null);
      setDrag(0);
    }
  };
  const open = (p: EsmeraObject, origin: HTMLElement) => {
    if (busy.current) return;
    trigger.current = origin;
    handingOff.current = false;
    const saved = drafts.current.get(p.id) ?? createQuickBuyDraft(p);
    drafts.current.set(p.id, saved);
    setDraft(saved);
    setError("");
    setStatus("idle");
    setPhase("opening");
    setActive(p);
    requestAnimationFrame(() => requestAnimationFrame(() => setPhase("open")));
  };
  const update = (next: QuickBuyDraft) => {
    if (!active || busy.current) return;
    drafts.current.set(active.id, next);
    setDraft(next);
    setError("");
  };
  const openBag = () =>
    globalThis.dispatchEvent(
      new CustomEvent("esmera:open-bag", {
        detail: { trigger: trigger.current },
      }),
    );

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      globalThis.clearTimeout(toastTimer.current);
    };
  }, []);
  // Lock only while this dialog owns the screen; restore before opening the shared bag.
  useEffect(() => {
    if (!active && !lightbox) return;
    const root = content.current?.closest(".esm-editorial");
    const siblings = [
      document.querySelector(".esv-header"),
      document.querySelector("footer"),
      root?.querySelector(".esm-pdp-content"),
      root?.querySelector(".related-section"),
    ].filter(Boolean) as HTMLElement[];
    const oldInert = siblings.map((el) => el.inert);
    siblings.forEach((el) => el.inert = true);
    const body = document.body;
    const old = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    const scrollY = globalThis.scrollY;
    Object.assign(body.style, {
      position: "fixed",
      top: `-${scrollY}px`,
      width: "100%",
      overflow: "hidden",
    });
    const visual = globalThis.visualViewport;
    const resize = () =>
      setViewport({
        height: visual?.height ?? innerHeight,
        top: visual?.offsetTop ?? 0,
      });
    resize();
    visual?.addEventListener("resize", resize);
    visual?.addEventListener("scroll", resize);
    const frame = requestAnimationFrame(() => panel.current?.focus());
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        void close();
      }
      if (event.key !== "Tab" || !panel.current) return;
      const items = focusables(panel.current);
      const first = items[0], last = items[items.length - 1];
      if (!items.length) {
        event.preventDefault();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === panel.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          document.activeElement === panel.current)
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    globalThis.addEventListener("keydown", keydown);
    return () => {
      cancelAnimationFrame(frame);
      globalThis.removeEventListener("keydown", keydown);
      visual?.removeEventListener("resize", resize);
      visual?.removeEventListener("scroll", resize);
      siblings.forEach((el, i) => el.inert = oldInert[i]);
      Object.assign(body.style, old);
      globalThis.scrollTo({ top: scrollY, behavior: "auto" });
      if (!handingOff.current) trigger.current?.focus({ preventScroll: true });
    };
  }, [Boolean(active), Boolean(lightbox)]);

  const addQuick = async () => {
    if (!active || busy.current) return;
    const personalized = isFramePersonalizationProduct(active);
    const problem = personalized
      ? validateFramePersonalization(draft.personalization)
      : null;
    if (problem) {
      setError(problem);
      requestAnimationFrame(() =>
        panel.current?.querySelector<HTMLElement>(
          !draft.personalization.finish
            ? "#quick-finish"
            : draft.personalization.mode === "custom"
            ? "#quick-custom"
            : "#presetList button",
        )?.focus()
      );
      return;
    }
    busy.current = true;
    setStatus("adding");
    const accepted = requestCartAdd(
      active,
      draft,
      personalized ? draft.personalization : undefined,
    );
    if (!accepted) {
      busy.current = false;
      setStatus("idle");
      setError("Não foi possível adicionar. Tente novamente.");
      return;
    }
    setStatus("added");
    await pause(650);
    // Como no modelo: a gaveta fecha e um aviso discreto oferece abrir a sacola.
    handingOff.current = false;
    setPhase("closing");
    await pause(reducedMotion() ? 0 : 340);
    if (!alive.current) return;
    setActive(null);
    busy.current = false;
    setToast(true);
    globalThis.clearTimeout(toastTimer.current);
    toastTimer.current = globalThis.setTimeout(() => setToast(false), 3000);
  };

  useEffect(() => {
    const root = content.current;
    if (!root) return;
    let slide = 0, quantity = 1, zoom = 1;
    let mainBusy = false;
    const gallery = product.gallery.length
      ? product.gallery
      : [{ url: product.image, alt: product.alt, fullUrl: "" }];
    const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
      root.querySelector<T>(`#${id}`)!;
    const image = (index: number) => {
      const photo = document.createElement("img");
      photo.src = gallery[index].fullUrl || gallery[index].url;
      photo.alt = gallery[index].alt || product.title;
      photo.style.cssText =
        "width:100%;height:100%;object-fit:contain;object-position:center";
      return photo;
    };
    // Zoom da foto principal: os botões −/+ vão de 100% a 200%; clicar (ou
    // tocar) na foto amplia 200% no ponto escolhido e clicar de novo volta.
    // Ampliada, a foto acompanha o ponteiro; no toque, arrastar desloca.
    const MAX_ZOOM = 2;
    const frame = byId("stageFrame");
    const applyZoom = () => {
      const canvas = byId("stageCanvas");
      canvas.style.transform = `scale(${zoom})`;
      byId("zoomValue").textContent = `${Math.round(zoom * 100)}%`;
      byId<HTMLButtonElement>("zoomOutBtn").disabled = zoom <= 1;
      byId<HTMLButtonElement>("zoomInBtn").disabled = zoom >= MAX_ZOOM;
      frame?.classList.toggle("is-zoomed", zoom > 1);
    };
    const clamp = (value: number) => Math.min(100, Math.max(0, value));
    let origin = { x: 50, y: 50 };
    const setOrigin = (x: number, y: number) => {
      origin = { x: clamp(x), y: clamp(y) };
      byId("stageCanvas").style.transformOrigin = `${origin.x}% ${origin.y}%`;
    };
    const pointAt = (event: PointerEvent | MouseEvent) => {
      const box = frame!.getBoundingClientRect();
      return {
        x: ((event.clientX - box.left) / box.width) * 100,
        y: ((event.clientY - box.top) / box.height) * 100,
      };
    };
    const show = (index: number) => {
      slide = (index + gallery.length) % gallery.length;
      zoom = 1;
      byId("stageCanvas").replaceChildren(image(slide));
      applyZoom();
      byId("currentSlideNum").textContent = String(slide + 1).padStart(2, "0");
      root.querySelectorAll(".thumb-btn").forEach((btn, i) => {
        btn.classList.toggle("is-active", i === slide);
        btn.setAttribute("aria-selected", String(i === slide));
      });
    };
    const rail = byId("thumbRail");
    rail.replaceChildren(...gallery.map((_, i) => {
      const button = document.createElement("button");
      button.className = "thumb-btn";
      button.setAttribute("role", "tab");
      button.setAttribute(
        "aria-label",
        `Vue ${i + 1}: ${gallery[i].alt || product.title}`.replace(
          "Vue",
          "Vista",
        ),
      );
      button.append(image(i));
      button.addEventListener("click", () => show(i));
      button.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const next = (i + (e.key === "ArrowRight" ? 1 : gallery.length - 1)) %
            gallery.length;
          show(next);
          (rail.children[next] as HTMLElement).focus();
        }
      });
      return button;
    }));
    show(0);
    const events = new AbortController();
    const on = (id: string, fn: (event: MouseEvent) => void) =>
      byId(id)?.addEventListener("click", fn, { signal: events.signal });
    on("prevSlideBtn", () => show(slide - 1));
    on("nextSlideBtn", () => show(slide + 1));
    on("zoomInBtn", () => {
      if (zoom <= 1) setOrigin(50, 50);
      zoom = Math.min(MAX_ZOOM, zoom + .25);
      applyZoom();
    });
    on("zoomOutBtn", () => {
      zoom = Math.max(1, zoom - .25);
      applyZoom();
    });
    if (frame) {
      let drag: { x: number; y: number; origin: typeof origin } | null = null;
      let dragged = false;
      frame.addEventListener("pointerdown", (event) => {
        dragged = false;
        if (zoom <= 1 || event.pointerType === "mouse") return;
        drag = { x: event.clientX, y: event.clientY, origin };
        try {
          frame.setPointerCapture(event.pointerId);
        } catch {
          // Sem captura o arraste segue funcionando dentro da foto.
        }
      }, { signal: events.signal });
      frame.addEventListener("pointermove", (event) => {
        if (zoom <= 1) return;
        if (event.pointerType === "mouse") {
          const point = pointAt(event);
          setOrigin(point.x, point.y);
          return;
        }
        if (!drag) return;
        // O conteúdo acompanha o dedo: a origem anda no sentido contrário.
        const box = frame.getBoundingClientRect();
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (Math.hypot(dx, dy) > 6) dragged = true;
        // Sem a transição do zoom, a foto anda junto com o dedo.
        frame.classList.add("is-dragging");
        setOrigin(
          drag.origin.x - (dx / box.width) * 100 / (zoom - 1),
          drag.origin.y - (dy / box.height) * 100 / (zoom - 1),
        );
      }, { signal: events.signal });
      const endDrag = () => {
        drag = null;
        frame.classList.remove("is-dragging");
      };
      frame.addEventListener("pointerup", endDrag, { signal: events.signal });
      frame.addEventListener("pointercancel", endDrag, {
        signal: events.signal,
      });
      frame.addEventListener("click", (event) => {
        if ((event.target as Element).closest("#openLightboxBtn")) return;
        if (dragged) {
          dragged = false;
          return;
        }
        if (zoom > 1) {
          zoom = 1;
        } else {
          const point = pointAt(event);
          setOrigin(point.x, point.y);
          zoom = MAX_ZOOM;
        }
        applyZoom();
      }, { signal: events.signal });
    }
    on("openLightboxBtn", (e) => {
      trigger.current = e.currentTarget as HTMLElement;
      handingOff.current = false;
      setPhase("open");
      setLightboxIndex(slide);
      setLightbox(image(slide).src);
    });
    on("pdpQtyMinus", () => {
      quantity = Math.max(1, quantity - 1);
      byId("pdpQtyVal").textContent = String(quantity);
    });
    on("pdpQtyPlus", () => {
      quantity = Math.min(99, quantity + 1);
      byId("pdpQtyVal").textContent = String(quantity);
    });
    const initializeFrames = () => {
      const select = byId<HTMLSelectElement>("framePhrase");
      if (!select) return;
      const initial = createQuickBuyDraft(product).personalization;
      select.replaceChildren(
        new Option("Selecione uma frase", ""),
        ...framePhraseOptions(initial.size).map((phrase) =>
          new Option(phrase, phrase)
        ),
      );
      byId<HTMLTextAreaElement>("frameText").maxLength = maxFrameTextLength(
        initial.size,
      );
      byId<HTMLSelectElement>("frameMode").addEventListener("change", (e) => {
        const custom =
          (e.currentTarget as HTMLSelectElement).value === "custom";
        byId("frameTextLabel").hidden = !custom;
        byId("framePhraseLabel").hidden = custom;
      }, { signal: events.signal });
    };
    initializeFrames();
    const addMain = (origin: HTMLElement) => {
      if (mainBusy || product.availability === "archive") return;
      const next = createQuickBuyDraft(product);
      next.quantity = quantity;
      const selected = byId<HTMLSelectElement>("pdpVariant")?.value;
      if (selected) {
        next.variant = product.variants.find((v) => v.sku === selected);
      }
      let personalization: FramePersonalization | undefined;
      if (isFramePersonalizationProduct(product)) {
        personalization = {
          ...changeQuickBuyVariant(product, next, next.variant).personalization,
          finish:
            byId<HTMLSelectElement>("frameFinish").value as "silver" | "gold" ||
            null,
          mode: byId<HTMLSelectElement>("frameMode").value as
            | "preset"
            | "custom",
          text: byId<HTMLSelectElement>("frameMode").value === "custom"
            ? byId<HTMLTextAreaElement>("frameText").value
            : byId<HTMLSelectElement>("framePhrase").value,
        };
        const problem = validateFramePersonalization(personalization);
        if (problem) {
          byId("pdpFeedback").textContent = problem;
          byId(
            !personalization.finish
              ? "frameFinish"
              : personalization.mode === "custom"
              ? "frameText"
              : "framePhrase",
          ).focus();
          return;
        }
      }
      mainBusy = true;
      if (requestCartAdd(product, next, personalization)) {
        trigger.current = origin;
        openBag();
      } else {byId("pdpFeedback").textContent =
          "Não foi possível adicionar. Tente novamente.";}
      globalThis.setTimeout(() => {
        mainBusy = false;
      }, 400);
    };
    on("addToCartBtn", () => addMain(byId("addToCartBtn")));
    on("mobileAddBtn", () => addMain(byId("mobileAddBtn")));
    if (product.availability === "archive") {
      byId<HTMLButtonElement>("addToCartBtn").disabled = true;
      byId("addToCartBtn").textContent = "Indisponível";
      if (byId("mobileAddBtn")) {
        byId<HTMLButtonElement>("mobileAddBtn").disabled = true;
        byId("mobileAddBtn").textContent = "Indisponível";
      }
    }
    root.querySelectorAll<HTMLButtonElement>(".accordion-trigger").forEach((
      button,
    ) =>
      button.addEventListener("click", () => {
        const expanded = button.getAttribute("aria-expanded") === "true";
        button.setAttribute("aria-expanded", String(!expanded));
        button.parentElement?.classList.toggle("is-open", !expanded);
      }, { signal: events.signal })
    );
    const fav = byId("favBtn");
    const refreshFavorite = () => {
      const selected = isFavorite(product.id);
      fav.classList.toggle("is-favorited", selected);
      fav.setAttribute("aria-pressed", String(selected));
    };
    refreshFavorite();
    // Mesmo fluxo dos cards: 1º favorito pede nome + WhatsApp.
    on("favBtn", () =>
      toggleFavorite({
        id: product.id,
        title: product.title,
        image: product.image,
        price: product.isInquiry ? "Sob consulta" : product.formattedPrice,
      }));
    const unsubscribeWishlist = subscribeWishlist(refreshFavorite);
    events.signal.addEventListener("abort", unsubscribeWishlist, {
      once: true,
    });
    return () => events.abort();
  }, [product.id, markup]);

  const variants = active?.variants.filter((v) => !v.disabled) ?? [];
  const cents = draft.variant?.priceCents ?? active?.priceCents;
  const personalized = active && isFramePersonalizationProduct(active);
  const gallery = product.gallery.length
    ? product.gallery
    : [{ url: product.image, fullUrl: "" }];
  const changeLightbox = (step: number) => {
    const index = (lightboxIndex + step + gallery.length) % gallery.length;
    setLightboxIndex(index);
    setLightbox(gallery[index].fullUrl || gallery[index].url);
  };
  return (
    <>
      {/* Escaped CMS values inside the trusted, local reference template. */}
      {/* deno-lint-ignore react-no-danger */}
      <div
        ref={content}
        class="esm-pdp-content"
        dangerouslySetInnerHTML={{ __html: markup }}
      />
      <div class="esm-recommendations-model">
        <section class="related-section" id="relacionados">
          <div class="section-head">
            <div>
              <p class="eyebrow">Curadoria</p>
              <h2 class="section-title">Você também vai gostar.</h2>
            </div>
            <a class="explore-link" href="/colecao">
              Explorar todas as peças →
            </a>
          </div>
          <div class="products-grid" id="relatedGrid" ref={relatedGrid}>
            {relatedItems.map((p) => (
              <CollectionProductCard
                key={p.id}
                product={p}
                detail={relatedDetails.get(p.id)}
                onQuick={open}
                href={`/produto/${encodeURIComponent(p.slug)}`}
              />
            ))}
          </div>
        </section>
        {(active || lightbox) && (
          <div
            class={`esm-quick-layer is-${phase}`}
            style={viewport
              ? { height: `${viewport.height}px`, top: `${viewport.top}px` }
              : undefined}
          >
            <div
              class={`overlay${phase === "open" ? " is-visible" : ""}`}
              onClick={() => void close()}
            />
            {active
              ? (
                <aside
                  ref={panel}
                  class={`frame-panel${phase === "open" ? " is-open" : ""}`}
                  id="framePanel"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="fpTitle"
                  tabIndex={-1}
                  style={{
                    transform: drag > 0 ? `translateY(${drag}px)` : undefined,
                  }}
                >
                  <button
                    type="button"
                    class="sheet-handle-wrap"
                    aria-label="Arrastar para baixo para fechar"
                    disabled={status !== "idle"}
                    onPointerDown={(e) => {
                      if (status !== "idle") return;
                      dragStart.current = e.clientY;
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      if (dragStart.current !== null) {
                        setDrag(Math.max(0, e.clientY - dragStart.current));
                      }
                    }}
                    onPointerCancel={() => {
                      dragStart.current = null;
                      setDrag(0);
                    }}
                    onPointerUp={(e) => {
                      const distance = dragStart.current === null
                        ? 0
                        : e.clientY - dragStart.current;
                      dragStart.current = null;
                      if (distance > 65) void close();
                      else setDrag(0);
                    }}
                  >
                    <span class="sheet-handle" />
                  </button>
                  <div class="fp-body">
                    <div class="fp-header">
                      <div class="fp-thumb" id="fpThumb">
                        <img
                          src={photoURL(active)}
                          alt={active.alt || active.title}
                        />
                      </div>
                      <div>
                        <p class="fp-material" id="fpMaterial">
                          {active.material}
                        </p>
                        <h3 class="fp-title" id="fpTitle">{active.title}</h3>
                        <p class="fp-price tabular" id="fpPrice">
                          {draft.variant?.formattedPrice ||
                            active.formattedPrice}
                        </p>
                        <p class="fp-installments tabular" id="fpInstallments">
                          {typeof cents === "number"
                            ? installmentText(cents)
                            : ""}
                        </p>
                        <p class="fp-dims tabular" id="fpDims">
                          {[
                            productDimensions(active) || (personalized
                              ? frameSizeLabel(draft.personalization.size)
                              : ""),
                            getAvailabilityMeta(active.availability).label,
                          ].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <button
                        class="close-btn"
                        id="closeFpBtn"
                        type="button"
                        aria-label="Fechar compra rápida"
                        disabled={status !== "idle"}
                        onClick={() => void close()}
                      >
                        <svg viewBox="0 0 24 24">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>
                    {variants.length > 1 && (
                      <label class="field-label esm-real-option">
                        Opção<select
                          value={draft.variant?.sku}
                          disabled={status !== "idle"}
                          onChange={(e) =>
                            update(
                              changeQuickBuyVariant(
                                active,
                                draft,
                                variants.find((v) =>
                                  v.sku === e.currentTarget.value
                                ),
                              ),
                            )}
                        >
                          {variants.map((v) => (
                            <option key={v.sku} value={v.sku}>{v.label}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    <p
                      class="fp-editorial-desc"
                      id="fpEditorialDesc"
                      hidden={Boolean(personalized)}
                    >
                      {active.description}
                    </p>
                    {personalized && (
                      <div class="phrase-section" id="phraseSection">
                        <p class="field-label">Cor da frase</p>
                        <div
                          class="segmented-tabs"
                          role="group"
                          aria-label="Cor da frase"
                          id="quick-finish"
                          tabIndex={-1}
                        >
                          {(["silver", "gold"] as const).map((finish) => (
                            <button
                              key={finish}
                              type="button"
                              class={`seg-tab${
                                draft.personalization.finish === finish
                                  ? " is-active"
                                  : ""
                              }`}
                              aria-pressed={draft.personalization.finish ===
                                finish}
                              disabled={status !== "idle"}
                              onClick={() =>
                                update({
                                  ...draft,
                                  personalization: {
                                    ...draft.personalization,
                                    finish,
                                  },
                                })}
                            >
                              {finish === "silver" ? "Prata" : "Dourada"}
                            </button>
                          ))}
                        </div>
                        <div
                          class="segmented-tabs"
                          role="tablist"
                          aria-label="Tipo de frase"
                        >
                          <button
                            class={`seg-tab${
                              draft.personalization.mode === "preset"
                                ? " is-active"
                                : ""
                            }`}
                            id="tabPreset"
                            type="button"
                            role="tab"
                            aria-selected={draft.personalization.mode ===
                              "preset"}
                            aria-controls="presetList"
                            disabled={status !== "idle"}
                            onClick={() =>
                              update(changeQuickBuyMode(draft, "preset"))}
                            onKeyDown={(e) => {
                              if (e.key === "ArrowRight") {
                                update(changeQuickBuyMode(draft, "custom"));
                                document.getElementById("tabCustom")?.focus();
                              }
                            }}
                          >
                            Frase pronta
                          </button>
                          <button
                            class={`seg-tab${
                              draft.personalization.mode === "custom"
                                ? " is-active"
                                : ""
                            }`}
                            id="tabCustom"
                            type="button"
                            role="tab"
                            aria-selected={draft.personalization.mode ===
                              "custom"}
                            aria-controls="customPane"
                            disabled={status !== "idle"}
                            onClick={() =>
                              update(changeQuickBuyMode(draft, "custom"))}
                            onKeyDown={(e) => {
                              if (e.key === "ArrowLeft") {
                                update(changeQuickBuyMode(draft, "preset"));
                                document.getElementById("tabPreset")?.focus();
                              }
                            }}
                          >
                            Personalizar frase
                          </button>
                        </div>
                        <div
                          class="preset-list"
                          id="presetList"
                          role="radiogroup"
                          aria-label="Opções de frase pronta"
                          hidden={draft.personalization.mode !== "preset"}
                        >
                          {framePhraseOptions(draft.personalization.size).map(
                            (phrase) => (
                              <button
                                type="button"
                                key={phrase}
                                class={`preset-option${
                                  draft.preset === phrase ? " is-selected" : ""
                                }`}
                                role="radio"
                                aria-checked={draft.preset === phrase}
                                disabled={status !== "idle"}
                                onClick={() =>
                                  update(changeQuickBuyText(draft, phrase))}
                              >
                                <span>{phrase}</span>
                                <svg
                                  class="preset-check"
                                  viewBox="0 0 16 16"
                                  aria-hidden="true"
                                >
                                  <polyline
                                    points="3.5 8.5 6.5 11.5 12.5 4.5"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.4"
                                  />
                                </svg>
                              </button>
                            ),
                          )}
                        </div>
                        <div
                          class="custom-phrase-pane"
                          id="customPane"
                          hidden={draft.personalization.mode !== "custom"}
                        >
                          <div class="field-label-row">
                            <label class="field-label" for="quick-custom">
                              Sua frase
                            </label>
                            <span
                              class="field-counter tabular"
                              id="phraseCounter"
                            >
                              {draft.custom.length}/{maxFrameTextLength(
                                draft.personalization.size,
                              )}
                            </span>
                          </div>
                          <input
                            type="text"
                            id="quick-custom"
                            class={`phrase-input${error ? " has-error" : ""}`}
                            maxLength={maxFrameTextLength(
                              draft.personalization.size,
                            )}
                            autoComplete="off"
                            placeholder="Escreva a frase para gravação"
                            value={draft.custom}
                            disabled={status !== "idle"}
                            onInput={(e) =>
                              update(
                                changeQuickBuyText(
                                  draft,
                                  e.currentTarget.value,
                                ),
                              )}
                          />
                          <p class="field-hint">
                            Enviaremos a prévia pelo WhatsApp antes de produzir.
                          </p>
                        </div>
                      </div>
                    )}
                    <p
                      class={`field-error${error ? " is-visible" : ""}`}
                      id="phraseError"
                      role="alert"
                    >
                      {error}
                    </p>
                  </div>
                  <div class="fp-footer">
                    <div class="fp-actions">
                      <div
                        class="qty-box tabular"
                        role="group"
                        aria-label="Quantidade"
                      >
                        <button
                          class="qty-btn"
                          id="fpQtyMinus"
                          type="button"
                          aria-label="Diminuir quantidade"
                          disabled={status !== "idle" || draft.quantity <= 1}
                          onClick={() =>
                            update({
                              ...draft,
                              quantity: Math.max(1, draft.quantity - 1),
                            })}
                        >
                          −
                        </button>
                        <span class="qty-val" id="fpQtyVal">
                          {draft.quantity}
                        </span>
                        <button
                          class="qty-btn"
                          id="fpQtyPlus"
                          type="button"
                          aria-label="Aumentar quantidade"
                          disabled={status !== "idle" || draft.quantity >= 99}
                          onClick={() =>
                            update({
                              ...draft,
                              quantity: Math.min(99, draft.quantity + 1),
                            })}
                        >
                          +
                        </button>
                      </div>
                      <button
                        class="btn-emerald"
                        id="fpAddBtn"
                        type="button"
                        disabled={status !== "idle"}
                        onClick={() => void addQuick()}
                      >
                        {status === "added"
                          ? "Adicionado ✓"
                          : status === "adding"
                          ? "Adicionando…"
                          : "Adicionar ao carrinho"}
                      </button>
                    </div>
                    <a
                      href={`/produto/${encodeURIComponent(active.slug)}`}
                      class="fp-details-link"
                      id="fpDetailsLink"
                    >
                      Ver detalhes completos →
                    </a>
                    <span
                      class="esm-screen-reader"
                      role="status"
                      aria-live="polite"
                    >
                      {status === "added" ? "Peça adicionada ao carrinho." : ""}
                    </span>
                  </div>
                </aside>
              )
              : (
                <div
                  ref={panel}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Visualização em tela cheia"
                  tabIndex={-1}
                  class="esm-lightbox"
                >
                  <button
                    type="button"
                    onClick={() => void close()}
                    aria-label="Fechar tela cheia"
                  >
                    Fechar ×
                  </button>
                  <img
                    src={lightbox!}
                    alt={product.gallery[lightboxIndex]?.alt || product.title}
                  />
                  <div>
                    <button type="button" onClick={() => changeLightbox(-1)}>
                      ← Anterior
                    </button>
                    <span>{lightboxIndex + 1} / {gallery.length}</span>
                    <button type="button" onClick={() => changeLightbox(1)}>
                      Próxima →
                    </button>
                  </div>
                </div>
              )}
          </div>
        )}
        <div
          class={`toast${toast ? " is-visible" : ""}`}
          role="status"
          aria-live="polite"
        >
          <span>{toast ? "Adicionado ao carrinho" : ""}</span>
          <button
            class="toast-action"
            type="button"
            tabIndex={toast ? 0 : -1}
            onClick={() => {
              globalThis.clearTimeout(toastTimer.current);
              setToast(false);
              openBag();
            }}
          >
            Ver
          </button>
        </div>
      </div>
    </>
  );
}
