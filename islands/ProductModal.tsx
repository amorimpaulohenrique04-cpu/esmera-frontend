import type { ModalProductMedia } from "../lib/esmera/productDetail.ts";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import FramePersonalizationSelector from "../components/esmera/FramePersonalizationSelector.tsx";
import ProductRelated from "../components/esmera/ProductRelated.tsx";
import ProductStage, {
  type StageControls,
} from "../components/esmera/ProductStage.tsx";
import WishlistButton from "./WishlistButton.tsx";
import { getAvailabilityMeta } from "../components/esmera/availability.ts";
import { mediaIndexForKeys, orderGalleryMedia } from "../lib/esmera/gallery.ts";
import {
  createFramePersonalization,
  type FramePersonalization,
  isFramePersonalizationProduct,
  reconcileFramePersonalization,
  validateFramePersonalization,
} from "../lib/esmera/framePersonalization.ts";
import { buildInstallmentFromPriceCents } from "../lib/esmera/productCard.ts";
import { ensureProductModalStyles } from "../lib/esmera/productModalStyles.ts";
import { useProductModalLinkSync } from "../lib/esmera/useProductModalLinkSync.ts";
import type { EsmeraObject, EsmeraVariant } from "../lib/payload/types.ts";

interface ProductModalImage {
  src: string;
  fullSrc?: string;
  alt: string;
  key?: string;
  role?: string;
  width?: number;
  height?: number;
  fullWidth?: number;
  fullHeight?: number;
}

interface ProductFact {
  label: string;
  value: string;
}

interface OpenProductDetail {
  product?: EsmeraObject;
  trigger?: HTMLElement;
  handoff?: boolean;
}

type ModalPhase = "unmounted" | "opening" | "open" | "closing";
type RecommendationState = "idle" | "loading" | "ready" | "hidden";

const MODAL_TRANSITION_FALLBACK_MS = 230;

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function normalized(value?: string | null): string {
  return value?.trim() ?? "";
}

function toModalImage(
  media: EsmeraObject["gallery"][number],
  product: EsmeraObject,
): ProductModalImage {
  const src = normalized(media.url);
  return {
    src,
    fullSrc: normalized(media.fullUrl) || src,
    alt: normalized(media.alt) || `${product.title} — ${media.role}`,
    key: media.key,
    role: media.role,
    width: media.width,
    height: media.height,
    fullWidth: media.fullWidth,
    fullHeight: media.fullHeight,
  };
}

export function getProductModalImages(
  product: EsmeraObject,
): ProductModalImage[] {
  const ordered = orderGalleryMedia(product.gallery);
  const candidates = ordered.map((media) => toModalImage(media, product));

  if (candidates.length === 0) {
    const primarySrc = normalized(product.image);
    candidates.push({
      src: primarySrc,
      fullSrc: primarySrc,
      alt: normalized(product.alt),
      role: "cover",
    });
    if (product.detailImage) {
      const detailSrc = normalized(product.detailImage);
      candidates.push({
        src: detailSrc,
        fullSrc: detailSrc,
        alt: `${product.title} — detalhe`,
        role: "detail",
      });
    }
  }

  const seen = new Set<string>();
  return candidates.filter((image) => {
    if (!image.src || seen.has(image.src)) return false;
    seen.add(image.src);
    return true;
  });
}

export function getProductFacts(product: EsmeraObject): ProductFact[] {
  const candidates: ProductFact[] = [
    { label: "Código", value: normalized(product.code) },
    { label: "Categoria", value: normalized(product.category) },
    { label: "Material", value: normalized(product.material) },
    { label: "Edição", value: normalized(product.edition) },
    ...product.attributes.map((attribute) => ({
      label: normalized(attribute.label),
      value: normalized(attribute.value),
    })),
  ];

  const labels = new Set<string>();
  return candidates.filter((fact) => {
    const key = fact.label.toLocaleLowerCase("pt-BR");
    if (!fact.label || !fact.value || labels.has(key)) return false;
    labels.add(key);
    return true;
  });
}

/** Teto do seletor de quantidade no modal. */
const MAX_QUANTITY = 20;

/** "12 × 8 cm (altura × largura)"; só com as medidas cadastradas no CMS. */
function formatMeasures(specs: EsmeraObject["physicalSpecs"]): string {
  const cm = (mm?: number | null) =>
    mm && mm > 0
      ? (mm / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 })
      : "";
  const height = cm(specs?.heightMm);
  const width = cm(specs?.widthMm);
  if (height && width) return `${height} × ${width} cm (altura × largura)`;
  if (height) return `${height} cm de altura`;
  if (width) return `${width} cm de largura`;
  return "";
}

/** Como o pedido é finalizado; fica sob o botão de compra. */
function OrderNote() {
  return (
    <p class="esv-product-modal-note">
      O pedido é finalizado pelo WhatsApp, com atendimento da Esméra.
    </p>
  );
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.2"
    >
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

/** "DISPONÍVEL PARA AQUISIÇÃO" → "Disponível para aquisição". */
function sentenceCase(value: string): string {
  const lower = value.toLocaleLowerCase("pt-BR");
  return lower.charAt(0).toLocaleUpperCase("pt-BR") + lower.slice(1);
}

/** Teclas da vitrine não disparam enquanto a pessoa digita num campo. */
function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName));
}

export default function ProductModal() {
  useProductModalLinkSync();
  const [product, setProduct] = useState<EsmeraObject | null>(null);
  const [phase, setPhase] = useState<ModalPhase>("unmounted");
  const [recommendations, setRecommendations] = useState<EsmeraObject[]>([]);
  const [recommendationState, setRecommendationState] = useState<
    RecommendationState
  >("idle");
  const [selectedVariant, setSelectedVariant] = useState<
    EsmeraVariant | undefined
  >();
  const [personalization, setPersonalization] = useState<
    FramePersonalization | null
  >(null);
  const [personalizationAttempted, setPersonalizationAttempted] = useState(
    false,
  );
  const [quantity, setQuantity] = useState(1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const stageRef = useRef<StageControls | null>(null);
  const modalRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const phaseRef = useRef<ModalPhase>("unmounted");
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const afterCloseRef = useRef<(() => void) | null>(null);
  const handoffRef = useRef(false);

  const activeIndexRef = useRef(0);
  activeIndexRef.current = activeIndex;
  const fullscreenRef = useRef(false);
  fullscreenRef.current = fullscreen;

  const updatePhase = (next: ModalPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const images = useMemo(
    () => product ? getProductModalImages(product) : [],
    [product],
  );
  const facts = useMemo(
    () => product ? getProductFacts(product) : [],
    [product],
  );
  const availableVariants = useMemo(
    () => product?.variants.filter((variant) => !variant.disabled) ?? [],
    [product],
  );

  const chooseVariant = (next: EsmeraVariant | undefined) => {
    setSelectedVariant(next);
    setPersonalization((current) =>
      current && product
        ? reconcileFramePersonalization(product, next, current)
        : current
    );
    setPersonalizationAttempted(false);
    if (!next || next.mediaKeys.length === 0) return;
    const mediaIndex = mediaIndexForKeys(images, next.mediaKeys);
    if (mediaIndex >= 0) setActiveIndex(mediaIndex);
  };

  const finalizeClose = () => {
    if (phaseRef.current !== "closing") return;
    if (closeTimerRef.current !== null) {
      globalThis.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setFullscreen(false);
    updatePhase("unmounted");
    setProduct(null);
    setPersonalization(null);
    setPersonalizationAttempted(false);
    setRecommendations([]);
    setRecommendationState("idle");
    const afterClose = afterCloseRef.current;
    afterCloseRef.current = null;
    if (afterClose) globalThis.setTimeout(afterClose, 0);
  };

  const closeModal = (afterClose?: () => void) => {
    if (
      phaseRef.current === "closing" ||
      phaseRef.current === "unmounted"
    ) return;
    stageRef.current?.reset();
    afterCloseRef.current = afterClose ?? null;
    updatePhase("closing");
    closeTimerRef.current = globalThis.setTimeout(
      finalizeClose,
      MODAL_TRANSITION_FALLBACK_MS,
    );
  };

  // Favoritos, busca e outros caminhos podem abrir o popup sem a descrição.
  const completeProduct = (next: EsmeraObject) => {
    const missingFrameSpecs = isFramePersonalizationProduct(next) &&
      !next.physicalSpecs;
    if ((next.description && !missingFrameSpecs) || !next.slug) return;
    fetch(
      `/api/esmera-product-detail?slug=${encodeURIComponent(next.slug)}`,
      { headers: { accept: "application/json" } },
    )
      .then((response) => response.ok ? response.json() : null)
      .then((data: { product?: ModalProductMedia } | null) => {
        const detail = data?.product;
        if (!detail) return;
        setProduct((current) =>
          current?.slug === next.slug
            ? {
              ...current,
              description: current.description || detail.description,
              category: current.category || detail.category,
              physicalSpecs: current.physicalSpecs ?? detail.physicalSpecs,
            }
            : current
        );
      })
      .catch(() => {});
  };

  // A medida pode chegar depois da abertura, junto com o detalhe do produto.
  useEffect(() => {
    if (!product) return;
    setPersonalization((current) =>
      current && !current.size
        ? reconcileFramePersonalization(product, selectedVariant, current)
        : current
    );
  }, [product?.description, product?.physicalSpecs]);

  const selectProduct = (next: EsmeraObject) => {
    completeProduct(next);
    setActiveIndex(0);
    setFullscreen(false);
    setProduct(next);
    const initialVariant = next.variants.find((variant) => !variant.disabled);
    setSelectedVariant(initialVariant);
    setPersonalization(
      isFramePersonalizationProduct(next)
        ? createFramePersonalization(next, initialVariant)
        : null,
    );
    setPersonalizationAttempted(false);
    setRecommendations([]);
    setRecommendationState("loading");
    requestAnimationFrame(() => {
      modalRef.current?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      modalRef.current?.querySelector(".esv-product-modal-body")?.scrollTo({
        top: 0,
        behavior: "auto",
      });
    });
  };

  useEffect(() => {
    const open = (event: Event) => {
      const detail = (event as CustomEvent<OpenProductDetail>).detail;
      if (!detail?.product) return;

      void ensureProductModalStyles().then(() => {
        if (closeTimerRef.current !== null) {
          globalThis.clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
        afterCloseRef.current = null;
        triggerRef.current = detail.trigger ?? null;
        handoffRef.current = Boolean(detail.handoff);
        selectProduct(detail.product!);
        updatePhase("opening");
      });
    };

    globalThis.addEventListener("esmera:open-product", open);
    return () => globalThis.removeEventListener("esmera:open-product", open);
  }, []);

  useEffect(() => {
    if (phase !== "opening") return;
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => updatePhase("open"));
    });
    return () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
    };
  }, [phase]);

  const isMounted = phase !== "unmounted";

  useEffect(() => {
    if (!isMounted) return;
    const body = document.body;
    const root = document.documentElement;
    const handoff = handoffRef.current;
    handoffRef.current = false;
    const lockedScrollY = Math.abs(Number.parseInt(body.style.top || "0", 10));
    const scrollY = handoff ? lockedScrollY : globalThis.scrollY || 0;
    const previous = {
      rootOverflow: handoff ? "" : root.style.overflow,
      position: handoff ? "" : body.style.position,
      top: handoff ? "" : body.style.top,
      left: handoff ? "" : body.style.left,
      right: handoff ? "" : body.style.right,
      width: handoff ? "" : body.style.width,
      overflow: handoff ? "" : body.style.overflow,
    };

    root.classList.add("esv-product-modal-active");
    body.classList.add("esv-product-modal-open");
    root.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";

    return () => {
      root.classList.remove("esv-product-modal-active");
      body.classList.remove("esv-product-modal-open");
      if (root.classList.contains("esv-overlay-active")) return;
      root.style.overflow = previous.rootOverflow;
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.left = previous.left;
      body.style.right = previous.right;
      body.style.width = previous.width;
      body.style.overflow = previous.overflow;
      globalThis.scrollTo({ top: scrollY, left: 0, behavior: "auto" });
      globalThis.setTimeout(() => triggerRef.current?.focus(), 0);
    };
  }, [isMounted]);

  useEffect(() => {
    if (!isMounted || phase === "closing") return;
    const dialog = modalRef.current;
    if (!dialog) return;

    const frame = requestAnimationFrame(() => {
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.offsetParent !== null);
      const preferred = dialog.querySelector<HTMLElement>("[data-autofocus]");
      (preferred ?? focusables[0])?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [isMounted]);

  useEffect(() => {
    if (!isMounted || !product) return;
    const controller = new AbortController();
    setQuantity(1);
    setRecommendations([]);
    setRecommendationState("loading");
    const params = new URLSearchParams({ productId: product.id });
    if (product.category) params.set("category", product.category);

    fetch(`/api/esmera-recommendations?${params}`, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    })
      .then((response) => {
        if (!response.ok) throw new Error("recommendations failed");
        return response.json() as Promise<{ items?: EsmeraObject[] }>;
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        const items = Array.isArray(data.items)
          ? data.items.filter((item) => item.id !== product.id).slice(0, 4)
          : [];
        setRecommendations(items);
        setRecommendationState(items.length > 0 ? "ready" : "hidden");
      })
      .catch(() => {
        if (!controller.signal.aborted) setRecommendationState("hidden");
      });

    return () => controller.abort();
  }, [isMounted, product?.id, product?.category]);

  useEffect(() => {
    if (!product || images.length === 0 || phase === "closing") return;

    const onKeyDown = (event: KeyboardEvent) => {
      const dialog = modalRef.current;
      if (!dialog) return;

      // Esc desfaz um passo por vez: zoom, tela cheia e, por fim, o modal.
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (stageRef.current?.isZoomed()) stageRef.current.reset();
        else if (fullscreenRef.current) setFullscreen(false);
        else closeModal();
        return;
      }

      const typing = isEditableTarget(event.target);
      const plain = !event.altKey && !event.ctrlKey && !event.metaKey;
      if (!typing && plain && images.length > 1) {
        let nextIndex: number | null = null;
        if (event.key === "ArrowLeft") {
          nextIndex = (activeIndexRef.current - 1 + images.length) %
            images.length;
        } else if (event.key === "ArrowRight") {
          nextIndex = (activeIndexRef.current + 1) % images.length;
        } else if (event.key === "Home") {
          nextIndex = 0;
        } else if (event.key === "End") {
          nextIndex = images.length - 1;
        }
        if (nextIndex !== null) {
          event.preventDefault();
          setActiveIndex(nextIndex);
          return;
        }
      }
      if (!typing && plain) {
        if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          stageRef.current?.zoomBy(0.5);
          return;
        }
        if (event.key === "-") {
          event.preventDefault();
          stageRef.current?.zoomBy(-0.5);
          return;
        }
        if (event.key.toLowerCase() === "f") {
          event.preventDefault();
          setFullscreen((value) => !value);
          return;
        }
      }

      if (event.key !== "Tab") return;
      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.offsetParent !== null);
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
    return () => globalThis.removeEventListener("keydown", onKeyDown);
  }, [product, images.length, phase]);

  if (!isMounted || !product || images.length === 0) return null;

  const availability = getAvailabilityMeta(product.availability);
  const activePrice = selectedVariant?.formattedPrice ?? product.formattedPrice;
  const activePriceCents = selectedVariant
    ? selectedVariant.priceCents
    : product.priceCents;
  const activeIsInquiry = selectedVariant
    ? selectedVariant.isInquiry
    : product.isInquiry;
  const installment = activeIsInquiry
    ? null
    : buildInstallmentFromPriceCents(activePriceCents);
  const personalizationRequired = isFramePersonalizationProduct(product);
  const personalizationError = personalizationRequired
    ? validateFramePersonalization(personalization)
    : null;

  const measures = formatMeasures(product.physicalSpecs);
  const material = normalized(product.material);
  // A matéria sobe para a linha acima do nome; a ficha não a repete.
  const specFacts = material
    ? facts.filter((fact) => fact.label !== "Material")
    : facts;
  const showRelated = recommendationState === "loading" ||
    recommendationState === "ready";

  const addToCart = () => {
    if (personalizationRequired && personalizationError) {
      setPersonalizationAttempted(true);
      return;
    }
    const cartProduct = selectedVariant
      ? {
        ...product,
        variants: product.variants.map((variant) => ({
          ...variant,
          disabled: variant.sku !== selectedVariant.sku,
        })),
      }
      : product;

    closeModal();
    globalThis.dispatchEvent(
      new CustomEvent("esmera:add-to-enquiry", {
        detail: {
          product: cartProduct,
          handoff: true,
          quantity,
          personalization: personalizationRequired
            ? personalization ?? undefined
            : undefined,
        },
      }),
    );
  };

  return (
    <div
      class="esv-product-modal-backdrop"
      data-phase={phase}
      role="presentation"
    >
      <article
        ref={modalRef}
        class={`esv-product-modal${fullscreen ? " is-fullscreen" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="esv-product-modal-title"
        onTransitionEnd={(event) => {
          if (
            event.target === event.currentTarget &&
            event.propertyName === "opacity"
          ) finalizeClose();
        }}
      >
        <ProductStage
          images={images}
          activeIndex={activeIndex}
          fullscreen={fullscreen}
          onIndexChange={setActiveIndex}
          onFullscreenChange={setFullscreen}
          controls={stageRef}
        />

        <aside
          class="esv-product-modal-buybox"
          aria-hidden={fullscreen ? "true" : undefined}
          inert={fullscreen || undefined}
        >
          <div class="esv-product-modal-top">
            {/* Sem matéria, a linha fica vazia e o "fechar" não sai do lugar. */}
            <p
              class="esv-product-modal-material"
              aria-hidden={material ? undefined : "true"}
            >
              {material}
            </p>
            <button
              class="esv-product-modal-close"
              type="button"
              aria-label="Fechar detalhes da peça"
              onClick={() => closeModal()}
              data-autofocus="true"
            >
              <CloseIcon />
            </button>
          </div>

          <div class="esv-product-modal-body">
            <div class="esv-product-modal-title-row">
              <h2 id="esv-product-modal-title">{product.title}</h2>
              <span class="esv-product-modal-fav">
                <WishlistButton
                  productId={product.id}
                  productTitle={product.title}
                  productImage={product.image}
                  productPrice={product.isInquiry
                    ? "Sob consulta"
                    : product.formattedPrice}
                />
              </span>
            </div>
            {product.subtitle && (
              <p class="esv-product-modal-subtitle">{product.subtitle}</p>
            )}

            <div class="esv-product-modal-pricing">
              {activePrice && (
                <strong class="esv-product-modal-price">{activePrice}</strong>
              )}
              {installment && (
                <p class="esv-product-modal-installment">
                  {installment.prefix}
                  <strong>{installment.emphasis}</strong>
                  {installment.suffix}
                </p>
              )}
            </div>

            {product.description && (
              <p class="esv-product-modal-description">
                {product.description}
              </p>
            )}

            {availableVariants.length > 0 && !personalizationRequired && (
              <label class="esv-product-modal-variant">
                <span>Variação</span>
                <select
                  value={selectedVariant?.sku}
                  onChange={(event) =>
                    chooseVariant(
                      availableVariants.find((variant) =>
                        variant.sku === event.currentTarget.value
                      ),
                    )}
                >
                  {availableVariants.map((variant) => (
                    <option key={variant.sku} value={variant.sku}>
                      {variant.label} — {variant.formattedPrice}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {personalizationRequired && personalization && (
              <FramePersonalizationSelector
                product={product}
                variant={selectedVariant}
                value={personalization}
                onVariantChange={chooseVariant}
                onChange={(next) => {
                  setPersonalization(next);
                  setPersonalizationAttempted(false);
                }}
                error={personalizationAttempted ? personalizationError : null}
              />
            )}

            <dl class="esv-product-modal-facts">
              {specFacts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
              {measures && (
                <div>
                  <dt>Medidas</dt>
                  <dd>{measures}</dd>
                </div>
              )}
              <div>
                <dt>Disponibilidade</dt>
                <dd
                  class={`esv-product-modal-availability${
                    product.availability === "archive" ? " is-archive" : ""
                  }`}
                >
                  {sentenceCase(availability.compactLabel)}
                </dd>
              </div>
            </dl>

            {showRelated && (
              <ProductRelated
                loading={recommendationState === "loading"}
                items={recommendations}
                onSelect={selectProduct}
              />
            )}
          </div>

          <footer class="esv-product-modal-buybox-footer">
            <div class="esv-product-modal-actions">
              <div
                class="esv-product-modal-quantity"
                role="group"
                aria-label="Quantidade"
              >
                <button
                  type="button"
                  aria-label="Diminuir quantidade"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                >
                  −
                </button>
                <output aria-live="polite">{quantity}</output>
                <button
                  type="button"
                  aria-label="Aumentar quantidade"
                  disabled={quantity >= MAX_QUANTITY}
                  onClick={() =>
                    setQuantity((value) => Math.min(MAX_QUANTITY, value + 1))}
                >
                  +
                </button>
              </div>
              <button
                class="esv-product-modal-add"
                type="button"
                onClick={addToCart}
                aria-invalid={personalizationAttempted &&
                  Boolean(personalizationError)}
              >
                {personalizationRequired
                  ? "Adicionar personalizado"
                  : "Adicionar ao carrinho"}
              </button>
            </div>
            <OrderNote />
          </footer>
        </aside>
      </article>
    </div>
  );
}
