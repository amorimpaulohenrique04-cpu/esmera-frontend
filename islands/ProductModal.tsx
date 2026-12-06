import type { ModalProductMedia } from "../lib/esmera/productDetail.ts";
import {
  optimizePayloadMediaURL,
  payloadMediaSrcSet,
} from "../lib/esmera/mediaVariant.ts";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import FramePersonalizationSelector from "../components/esmera/FramePersonalizationSelector.tsx";
import ProductMediaViewer from "../components/esmera/ProductMediaViewer.tsx";
import { getAvailabilityMeta } from "../components/esmera/availability.ts";
import {
  buildGalleryPlates,
  cellSizes,
  type GalleryPlate,
  mediaIndexForKeys,
  orderGalleryMedia,
  plateIndexOfMedia,
  plateLabel,
} from "../lib/esmera/gallery.ts";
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

/** Situação da peça (do CMS) e como o pedido é finalizado. */
function AvailabilityNote(
  { title, class: className }: { title: string; class: string },
) {
  return (
    <div class={`esv-product-modal-note ${className}`}>
      <p>{title}</p>
      <p>O pedido é finalizado pelo WhatsApp, com atendimento da Esméra.</p>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <path
        d="M5 5l14 14M19 5 5 19"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.25"
      />
    </svg>
  );
}

function ArrowIcon({ direction }: { direction: "previous" | "next" }) {
  const path = direction === "previous"
    ? "M19 12H5m6-6-6 6 6 6"
    : "M5 12h14m-6-6 6 6-6 6";
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22">
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="1.2"
      />
    </svg>
  );
}

function modalImageSrcSet(image: ProductModalImage): string | undefined {
  const variants = payloadMediaSrcSet(image.src, 1600);
  if (variants) return variants;
  const candidates = [
    image.width && `${image.src} ${image.width}w`,
    image.fullWidth && image.fullSrc && image.fullSrc !== image.src &&
    `${image.fullSrc} ${image.fullWidth}w`,
  ].filter((candidate): candidate is string => Boolean(candidate));
  return candidates.length > 1 ? candidates.join(", ") : undefined;
}

interface GalleryFrameProps {
  view: "desktop" | "compact";
  plates: GalleryPlate[];
  activeIndex: number;
  images: ProductModalImage[];
  galleryRef: { current: HTMLDivElement | null };
  onActiveIndexChange: (index: number) => void;
  onOpenViewer: (index: number, trigger: HTMLElement) => void;
}

function GalleryFrame({
  view,
  plates,
  activeIndex,
  images,
  galleryRef,
  onActiveIndexChange,
  onOpenViewer,
}: GalleryFrameProps) {
  const positionLabel = plateLabel(activeIndex, plates.length);
  const changeSlide = (delta: number) => {
    onActiveIndexChange(
      (activeIndex + delta + plates.length) % plates.length,
    );
  };
  const preloadPlate = (index: number) => {
    if (plates.length === 0 || typeof Image === "undefined") return;
    const normalizedIndex = (index + plates.length) % plates.length;
    const plate = plates[normalizedIndex];
    plate.indices.forEach((imageIndex) => {
      const image = images[imageIndex];
      if (!image?.src) return;
      const preload = new Image();
      const srcSet = modalImageSrcSet(image);
      if (srcSet) preload.srcset = srcSet;
      preload.sizes = cellSizes(plate);
      preload.src = optimizePayloadMediaURL(image.src, 1200);
    });
  };
  const onGalleryKeyDown = (event: KeyboardEvent) => {
    if (plates.length < 2) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowLeft") {
      nextIndex = (activeIndex - 1 + plates.length) % plates.length;
    } else if (event.key === "ArrowRight") {
      nextIndex = (activeIndex + 1) % plates.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = plates.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    onActiveIndexChange(nextIndex);
  };

  return (
    <div
      class={`esv-product-modal-gallery-frame is-${view}`}
      onKeyDown={onGalleryKeyDown}
    >
      <div ref={galleryRef} class="esv-product-modal-gallery">
        {plates.map((plate, plateIndex) => {
          return (
            <div
              class={`esv-product-modal-slide ${
                plate.mount === "mounted"
                  ? "is-mounted"
                  : plate.columns === 2
                  ? "is-pair"
                  : "is-single"
              }${plateIndex === activeIndex ? " is-active" : ""}`}
              data-gallery-index={plateIndex}
              key={`${plate.mount}-${plate.indices.join("-")}`}
            >
              {plate.indices.map((imageIndex) => {
                const image = images[imageIndex];
                return (
                  <button
                    key={image.src}
                    class="esv-product-modal-image"
                    type="button"
                    aria-label={`Ampliar imagem ${
                      imageIndex + 1
                    } de ${images.length}`}
                    onClick={(event) =>
                      onOpenViewer(imageIndex, event.currentTarget)}
                  >
                    <img
                      src={optimizePayloadMediaURL(image.src, 1200)}
                      srcSet={modalImageSrcSet(image)}
                      sizes={cellSizes(plate)}
                      alt={image.alt}
                      width={image.width ?? image.fullWidth}
                      height={image.height ?? image.fullHeight}
                      loading={plateIndex === 0 ? "eager" : "lazy"}
                      {...{
                        fetchPriority: plateIndex === 0 ? "high" : "auto",
                      }}
                      decoding="async"
                    />
                    <span aria-hidden="true">Ampliar</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {view === "desktop" && plates.length > 1 && (
        <div class="esv-product-modal-gallery-bar">
          <div class="esv-product-modal-thumbs">
            {plates.map((plate, plateIndex) => {
              const image = images[plate.indices[0]];
              return (
                <button
                  type="button"
                  key={`thumb-${plate.indices.join("-")}`}
                  class={plateIndex === activeIndex ? "is-active" : ""}
                  aria-label={`Ver imagem ${
                    plateIndex + 1
                  } de ${plates.length}`}
                  aria-current={plateIndex === activeIndex ? "true" : undefined}
                  onPointerEnter={() => preloadPlate(plateIndex)}
                  onClick={() => onActiveIndexChange(plateIndex)}
                >
                  <img
                    src={optimizePayloadMediaURL(image.src, 240)}
                    alt=""
                    width={84}
                    height={56}
                    loading="lazy"
                    decoding="async"
                  />
                </button>
              );
            })}
          </div>
          <div class="esv-product-modal-gallery-controls">
            <button
              type="button"
              aria-label="Slide anterior da galeria"
              onPointerEnter={() => preloadPlate(activeIndex - 1)}
              onClick={() => changeSlide(-1)}
            >
              <ArrowIcon direction="previous" />
            </button>
            <span aria-live="polite">{positionLabel}</span>
            <button
              type="button"
              aria-label="Próximo slide da galeria"
              onPointerEnter={() => preloadPlate(activeIndex + 1)}
              onClick={() => changeSlide(1)}
            >
              <ArrowIcon direction="next" />
            </button>
          </div>
        </div>
      )}

      {plates.length > 1 && (
        <span
          class="esv-product-modal-gallery-mobile-counter"
          aria-hidden="true"
        >
          {positionLabel}
        </span>
      )}
    </div>
  );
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
  const [activeDesktopIndex, setActiveDesktopIndex] = useState(0);
  const [activeCompactIndex, setActiveCompactIndex] = useState(0);
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);
  const zoomIndexRef = useRef<number | null>(null);
  const modalRef = useRef<HTMLElement>(null);
  const desktopGalleryRef = useRef<HTMLDivElement>(null);
  const compactGalleryRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const viewerTriggerRef = useRef<HTMLElement | null>(null);
  const phaseRef = useRef<ModalPhase>("unmounted");
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const afterCloseRef = useRef<(() => void) | null>(null);
  const handoffRef = useRef(false);

  const updatePhase = (next: ModalPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const images = useMemo(
    () => product ? getProductModalImages(product) : [],
    [product],
  );
  const desktopPlates = useMemo(
    () => buildGalleryPlates(images, "editorial"),
    [images],
  );
  const compactPlates = useMemo(
    () => buildGalleryPlates(images, "compact"),
    [images],
  );
  const facts = useMemo(
    () => product ? getProductFacts(product) : [],
    [product],
  );
  const availableVariants = useMemo(
    () => product?.variants.filter((variant) => !variant.disabled) ?? [],
    [product],
  );

  const updateZoomIndex = (next: number | null) => {
    zoomIndexRef.current = next;
    setZoomIndex(next);
  };

  const openViewer = (index: number, trigger: HTMLElement) => {
    viewerTriggerRef.current = trigger;
    updateZoomIndex(index);
  };

  const closeViewer = () => {
    updateZoomIndex(null);
    globalThis.setTimeout(() => viewerTriggerRef.current?.focus(), 0);
  };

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
    if (mediaIndex < 0) return;

    const desktopIndex = plateIndexOfMedia(desktopPlates, mediaIndex);
    if (desktopIndex >= 0) setActiveDesktopIndex(desktopIndex);

    const compactIndex = plateIndexOfMedia(compactPlates, mediaIndex);
    if (compactIndex < 0) return;
    setActiveCompactIndex(compactIndex);

    if (
      typeof globalThis.matchMedia === "function" &&
      globalThis.matchMedia("(max-width: 767px)").matches
    ) {
      requestAnimationFrame(() => {
        const gallery = compactGalleryRef.current;
        if (!gallery) return;
        gallery.scrollTo({
          left: compactIndex * gallery.clientWidth,
          behavior: "smooth",
        });
      });
    }
  };

  const finalizeClose = () => {
    if (phaseRef.current !== "closing") return;
    if (closeTimerRef.current !== null) {
      globalThis.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    updateZoomIndex(null);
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
    updateZoomIndex(null);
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
    setActiveDesktopIndex(0);
    setActiveCompactIndex(0);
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
    updateZoomIndex(null);
    requestAnimationFrame(() => {
      modalRef.current?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      desktopGalleryRef.current?.scrollTo({ left: 0, behavior: "auto" });
      compactGalleryRef.current?.scrollTo({ left: 0, behavior: "auto" });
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
        viewerTriggerRef.current = null;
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
    if (!product || images.length < 2) return;
    const gallery = compactGalleryRef.current;
    if (!gallery || typeof globalThis.matchMedia !== "function") return;
    if (typeof IntersectionObserver === "undefined") return;

    const mediaQuery = globalThis.matchMedia("(max-width: 767px)");
    let observer: IntersectionObserver | null = null;

    const connect = () => {
      observer?.disconnect();
      observer = null;
      if (!mediaQuery.matches) return;

      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) =>
              entry.isIntersecting && entry.intersectionRatio >= 0.65
            )
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (!(visible?.target instanceof HTMLElement)) return;
          const nextIndex = Number(visible.target.dataset.galleryIndex);
          if (Number.isInteger(nextIndex)) setActiveCompactIndex(nextIndex);
        },
        { root: gallery, threshold: [0.65, 0.85] },
      );

      gallery.querySelectorAll<HTMLElement>("[data-gallery-index]").forEach(
        (element) => observer?.observe(element),
      );
    };

    connect();
    mediaQuery.addEventListener("change", connect);
    return () => {
      observer?.disconnect();
      mediaQuery.removeEventListener("change", connect);
    };
  }, [product, images.length, phase]);

  useEffect(() => {
    if (!product || images.length === 0 || phase === "closing") return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (zoomIndexRef.current !== null) return;
      const dialog = modalRef.current;
      if (!dialog) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        closeModal();
        return;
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
    <>
      <div
        class="esv-product-modal-backdrop"
        data-phase={phase}
        role="presentation"
        onClick={() => closeModal()}
      >
        <article
          ref={modalRef}
          class="esv-product-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="esv-product-modal-title"
          onClick={(event) => event.stopPropagation()}
          onTransitionEnd={(event) => {
            if (
              event.target === event.currentTarget &&
              event.propertyName === "opacity"
            ) finalizeClose();
          }}
        >
          <button
            class="esv-product-modal-close"
            type="button"
            aria-label="Fechar detalhes da peça"
            onClick={() => closeModal()}
            data-autofocus="true"
          >
            <span>Fechar</span>
            <CloseIcon />
          </button>

          <GalleryFrame
            view="desktop"
            plates={desktopPlates}
            activeIndex={activeDesktopIndex}
            images={images}
            galleryRef={desktopGalleryRef}
            onActiveIndexChange={setActiveDesktopIndex}
            onOpenViewer={openViewer}
          />
          <GalleryFrame
            view="compact"
            plates={compactPlates}
            activeIndex={activeCompactIndex}
            images={images}
            galleryRef={compactGalleryRef}
            onActiveIndexChange={setActiveCompactIndex}
            onOpenViewer={openViewer}
          />

          <div class="esv-product-modal-buybox">
            <div class="esv-product-modal-buybox-scroll">
              <div class="esv-product-modal-heading">
                {/* Sem matéria, a linha fica vazia: o título não sobe até o "Fechar". */}
                <p
                  class="esv-product-modal-material"
                  aria-hidden={material ? undefined : "true"}
                >
                  {material}
                </p>
                <h2 id="esv-product-modal-title">{product.title}</h2>
                {product.subtitle && (
                  <p class="esv-product-modal-subtitle">{product.subtitle}</p>
                )}
                <div class="esv-product-modal-pricing">
                  {activePrice && (
                    <strong class="esv-product-modal-price">
                      {activePrice}
                    </strong>
                  )}
                  {installment && (
                    <p class="esv-product-modal-installment">
                      {installment.prefix}
                      <strong>{installment.emphasis}</strong>
                      {installment.suffix}
                    </p>
                  )}
                </div>
              </div>

              <div class="esv-product-modal-sections">
                {product.description && (
                  <details class="esv-product-modal-section" open>
                    <summary>Descrição</summary>
                    <p class="esv-product-modal-description">
                      {product.description}
                    </p>
                  </details>
                )}
                {(facts.length > 0 || measures) && (
                  <details class="esv-product-modal-section">
                    <summary>Detalhes</summary>
                    <dl class="esv-product-modal-facts">
                      {facts.map((fact) => (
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
                    </dl>
                  </details>
                )}
              </div>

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

              <AvailabilityNote
                class="is-compact"
                title={availability.compactLabel}
              />

              {(recommendationState === "loading" ||
                recommendationState === "ready") && (
                <section
                  class="esv-product-modal-recommendations"
                  aria-busy={recommendationState === "loading"}
                >
                  <h3>VOCÊ TAMBÉM VAI GOSTAR</h3>
                  <div class="esv-product-modal-related-grid">
                    {recommendationState === "loading"
                      ? Array.from({ length: 4 }, (_, index) => (
                        <div
                          class="esv-product-modal-related-skeleton"
                          aria-hidden="true"
                          key={index}
                        >
                          <span />
                          <i />
                          <i />
                        </div>
                      ))
                      : recommendations.map((item) => (
                        <button
                          class="esv-product-modal-related-card"
                          type="button"
                          key={item.id}
                          onClick={() => selectProduct(item)}
                        >
                          <span class="esv-product-modal-related-media">
                            <img
                              src={optimizePayloadMediaURL(item.image, 480)}
                              alt={item.alt}
                              width="360"
                              height="450"
                              loading="lazy"
                              decoding="async"
                            />
                          </span>
                          <strong>{item.title}</strong>
                          <small>{item.formattedPrice}</small>
                        </button>
                      ))}
                  </div>
                </section>
              )}
            </div>

            <div class="esv-product-modal-buybox-footer">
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
                    onClick={() =>
                      setQuantity((value) => Math.max(1, value - 1))}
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
                  <span>
                    {personalizationRequired
                      ? "Adicionar personalizado"
                      : "Adicionar ao carrinho"}
                  </span>
                </button>
              </div>
              <AvailabilityNote
                class="is-wide"
                title={availability.compactLabel}
              />
            </div>
          </div>
        </article>
      </div>

      {zoomIndex !== null && images[zoomIndex] && (
        <ProductMediaViewer
          images={images}
          index={zoomIndex}
          title={product.title}
          onIndexChange={updateZoomIndex}
          onClose={closeViewer}
        />
      )}
    </>
  );
}
