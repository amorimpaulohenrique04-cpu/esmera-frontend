// Compra rápida compartilhada: gaveta lateral (desktop/tablet) e folha de
// baixo (celular), com o mesmo visual dos recomendados da ficha da peça. O
// visual vem de css/pages/pdp-recommendations.css (escopo
// .esm-recommendations-model, que este componente aplica).
import { useEffect, useRef, useState } from "preact/hooks";
import type { EsmeraObject } from "../../lib/payload/types.ts";
import {
  framePhraseOptions,
  frameSizeLabel,
  isFramePersonalizationProduct,
  maxFrameTextLength,
  validateFramePersonalization,
} from "../../lib/esmera/framePersonalization.ts";
import {
  changeQuickBuyMode,
  changeQuickBuyText,
  changeQuickBuyVariant,
  createQuickBuyDraft,
  productDimensions,
  type QuickBuyDraft,
  requestCartAdd,
} from "../../lib/esmera/quickBuy.ts";
import { getAvailabilityMeta } from "./availability.ts";
import { buildInstallmentFromPriceCents } from "../../lib/esmera/productCard.ts";
import { optimizePayloadMediaURL } from "../../lib/esmera/mediaVariant.ts";

export interface QuickBuyRequest {
  product: EsmeraObject;
  origin: HTMLElement;
  /** Muda a cada pedido, para reabrir a mesma peça. */
  id: number;
}

interface Props {
  request: QuickBuyRequest | null;
  /** Áreas da página que ficam inertes enquanto a gaveta está aberta. */
  inertSelectors?: string[];
}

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
const photoURL = (p: EsmeraObject) =>
  optimizePayloadMediaURL(p.gallery[0]?.url || p.image, 480);

export default function QuickBuyPanel(
  { request, inertSelectors = [".esv-header", "footer", "main"] }: Props,
) {
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const drafts = useRef(new Map<string, QuickBuyDraft>());
  const busy = useRef(false);
  const alive = useRef(true);
  const dragStart = useRef<number | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const [active, setActive] = useState<EsmeraObject | null>(null);
  const [draft, setDraft] = useState<QuickBuyDraft | null>(null);
  const [phase, setPhase] = useState("open");
  const [status, setStatus] = useState<"idle" | "adding" | "added">("idle");
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(0);
  const [toast, setToast] = useState(false);
  const [viewport, setViewport] = useState<
    { height: number; top: number } | null
  >(null);
  const reducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  const close = async () => {
    if (busy.current && status !== "added") return;
    setDrag(0);
    setPhase("closing");
    await pause(reducedMotion() ? 0 : 340);
    if (alive.current) {
      setActive(null);
      setDrag(0);
    }
  };
  const open = (p: EsmeraObject, origin: HTMLElement) => {
    if (busy.current) return;
    trigger.current = origin;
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
    if (request) open(request.product, request.origin);
  }, [request?.id]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      globalThis.clearTimeout(toastTimer.current);
    };
  }, []);

  // Trava a página só enquanto a gaveta é dona da tela.
  useEffect(() => {
    if (!active) return;
    const siblings = inertSelectors.flatMap((selector) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector))
    ).filter((el) => !el.contains(panel.current));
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
      trigger.current?.focus({ preventScroll: true });
    };
  }, [Boolean(active)]);

  const addQuick = async () => {
    if (!active || !draft || busy.current) return;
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
    setPhase("closing");
    await pause(reducedMotion() ? 0 : 340);
    if (!alive.current) return;
    setActive(null);
    busy.current = false;
    setToast(true);
    globalThis.clearTimeout(toastTimer.current);
    toastTimer.current = globalThis.setTimeout(() => setToast(false), 3000);
  };

  const variants = active?.variants.filter((v) => !v.disabled) ?? [];
  const cents = draft?.variant?.priceCents ?? active?.priceCents;
  const personalized = active && isFramePersonalizationProduct(active);

  return (
    <div class="esm-recommendations-model esm-quickbuy-host">
      {active && draft && (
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
                    {typeof cents === "number" ? installmentText(cents) : ""}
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
                          variants.find((v) => v.sku === e.currentTarget.value),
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
  );
}
