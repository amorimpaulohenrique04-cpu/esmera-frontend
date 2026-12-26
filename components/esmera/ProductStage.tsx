import { useEffect, useRef, useState } from "preact/hooks";
import {
  optimizePayloadMediaURL,
  payloadMediaSrcSet,
} from "../../lib/esmera/mediaVariant.ts";

export interface StageImage {
  src: string;
  fullSrc?: string;
  alt: string;
  width?: number;
  height?: number;
  fullWidth?: number;
  fullHeight?: number;
}

/** Comandos que o modal usa no teclado (Esc, +, −). */
export interface StageControls {
  zoomBy: (delta: number) => void;
  reset: () => void;
  isZoomed: () => boolean;
}

interface ProductStageProps {
  images: StageImage[];
  activeIndex: number;
  fullscreen: boolean;
  onIndexChange: (index: number) => void;
  onFullscreenChange: (next: boolean) => void;
  controls: { current: StageControls | null };
}

const MIN_SCALE = 1;
const MAX_SCALE = 3;
const CLICK_SCALE = 2.1;
const EASE = 0.14;

/** Contagem com dois dígitos: 4 → "04". */
export function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/** − e + desenhados em 1px: alinham ao centro, ao contrário dos caracteres. */
function ZoomIcon({ plus }: { plus?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="10"
      height="10"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      stroke-width="1.2"
    >
      {plus && <line x1="6" y1="1.5" x2="6" y2="10.5" />}
      <line x1="1.5" y1="6" x2="10.5" y2="6" />
    </svg>
  );
}

function stageSrcSet(image: StageImage): string | undefined {
  return payloadMediaSrcSet(image.src, 2000) || undefined;
}

function ExpandIcon() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.3"
    >
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
  );
}

function ChevronIcon({ direction }: { direction: "previous" | "next" }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.1"
    >
      <path d={direction === "previous" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}

/**
 * Vitrine da peça: miniaturas verticais, todas as fotos no mesmo quadro 3:2
 * (o formato de 95% do catálogo) e zoom óptico (clique amplia no ponto clicado, roda do mouse, arrastar para mover,
 * deslizar para trocar de foto). No zoom, troca a foto pela versão original.
 */
export default function ProductStage({
  images,
  activeIndex,
  fullscreen,
  onIndexChange,
  onFullscreenChange,
  controls,
}: ProductStageProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  // O zoom move o quadro inteiro; a foto só preenche o quadro.
  const imageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef(0);
  const cam = useRef({
    scale: 1,
    targetScale: 1,
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    pointerId: -1,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [fullLoaded, setFullLoaded] = useState<Record<number, boolean>>({});
  const total = images.length;
  const image = images[activeIndex];

  const render = () => {
    const c = cam.current;
    if (imageRef.current) {
      imageRef.current.style.transform =
        `translate3d(${c.x}px, ${c.y}px, 0) scale(${c.scale})`;
    }
  };

  const tick = () => {
    const c = cam.current;
    c.scale += (c.targetScale - c.scale) * EASE;
    c.x += (c.targetX - c.x) * EASE;
    c.y += (c.targetY - c.y) * EASE;
    const settled = Math.abs(c.targetScale - c.scale) < 0.0005 &&
      Math.abs(c.targetX - c.x) < 0.05 &&
      Math.abs(c.targetY - c.y) < 0.05;
    if (settled) {
      c.scale = c.targetScale;
      c.x = c.targetX;
      c.y = c.targetY;
    }
    render();
    frameRef.current = settled ? 0 : requestAnimationFrame(tick);
  };

  const animate = () => {
    if (
      typeof globalThis.matchMedia === "function" &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const c = cam.current;
      c.scale = c.targetScale;
      c.x = c.targetX;
      c.y = c.targetY;
      render();
      return;
    }
    if (!frameRef.current) frameRef.current = requestAnimationFrame(tick);
  };

  const clampPan = (x: number, y: number, scale: number) => {
    const img = imageRef.current;
    const viewport = viewportRef.current;
    if (scale <= 1.001 || !img || !viewport) return { x: 0, y: 0 };
    const baseW = img.offsetWidth;
    const baseH = img.offsetHeight;
    const maxX = Math.max(0, (baseW * scale - viewport.clientWidth * 0.72) / 2);
    const maxY = Math.max(
      0,
      (baseH * scale - viewport.clientHeight * 0.72) / 2,
    );
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const zoomTo = (next: number, focusX?: number, focusY?: number) => {
    const c = cam.current;
    const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, next));
    if (scale === 1) {
      c.targetScale = 1;
      c.targetX = 0;
      c.targetY = 0;
    } else if (focusX !== undefined && focusY !== undefined) {
      const rect = viewportRef.current!.getBoundingClientRect();
      const relX = focusX - (rect.left + rect.width / 2);
      const relY = focusY - (rect.top + rect.height / 2);
      const ratio = scale / c.targetScale;
      const bounded = clampPan(
        c.targetX * ratio - relX * (ratio - 1),
        c.targetY * ratio - relY * (ratio - 1),
        scale,
      );
      c.targetScale = scale;
      c.targetX = bounded.x;
      c.targetY = bounded.y;
    } else {
      const bounded = clampPan(c.targetX, c.targetY, scale);
      c.targetScale = scale;
      c.targetX = bounded.x;
      c.targetY = bounded.y;
    }
    setZoom(c.targetScale);
    animate();
  };

  controls.current = {
    zoomBy: (delta) => zoomTo(cam.current.targetScale + delta),
    reset: () => zoomTo(1),
    isZoomed: () => cam.current.targetScale > 1,
  };

  // Troca de foto sempre volta ao enquadramento inteiro.
  useEffect(() => {
    const c = cam.current;
    c.scale = c.targetScale = 1;
    c.x =
      c.targetX =
      c.y =
      c.targetY =
        0;
    setZoom(1);
    render();
  }, [activeIndex, images]);

  // Ao sair da tela cheia, a área encolhe: o enquadramento é refeito.
  useEffect(() => {
    if (cam.current.targetScale > 1) zoomTo(cam.current.targetScale);
  }, [fullscreen]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  // Roda do mouse/trackpad: precisa de listener não passivo.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomTo(
        cam.current.targetScale - event.deltaY * 0.0022,
        event.clientX,
        event.clientY,
      );
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  // A foto original entra só no zoom e depois de carregada.
  const wantsFull = zoom > 1 && Boolean(image?.fullSrc) &&
    image.fullSrc !== image.src;
  useEffect(() => {
    if (!wantsFull || fullLoaded[activeIndex] || !image?.fullSrc) return;
    const preload = new Image();
    preload.src = image.fullSrc;
    preload.decode()
      .then(() =>
        setFullLoaded((current) => ({ ...current, [activeIndex]: true }))
      )
      .catch(() => {});
  }, [wantsFull, activeIndex]);

  const go = (delta: number) =>
    onIndexChange((activeIndex + delta + total) % total);

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const c = cam.current;
    c.pointerId = event.pointerId;
    c.moved = false;
    c.startX = event.clientX;
    c.startY = event.clientY;
    c.originX = c.targetX;
    c.originY = c.targetY;
    if (c.targetScale > 1) {
      setDragging(true);
      viewportRef.current?.setPointerCapture(event.pointerId);
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    const c = cam.current;
    if (c.pointerId !== event.pointerId) return;
    const dx = event.clientX - c.startX;
    const dy = event.clientY - c.startY;
    if (Math.hypot(dx, dy) > 5) c.moved = true;
    if (c.targetScale > 1) {
      const bounded = clampPan(c.originX + dx, c.originY + dy, c.targetScale);
      c.targetX = bounded.x;
      c.targetY = bounded.y;
      animate();
    }
  };

  const onPointerUp = (event: PointerEvent) => {
    const c = cam.current;
    if (c.pointerId !== event.pointerId) return;
    c.pointerId = -1;
    setDragging(false);
    const dx = event.clientX - c.startX;
    if (c.targetScale === 1 && Math.abs(dx) > 48 && total > 1) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    if (!c.moved) {
      if (c.targetScale === 1) {
        zoomTo(CLICK_SCALE, event.clientX, event.clientY);
      } else zoomTo(1);
    }
  };

  const onPointerCancel = () => {
    cam.current.pointerId = -1;
    setDragging(false);
  };

  if (!image) return null;
  const showFull = wantsFull && fullLoaded[activeIndex];

  return (
    <section class="esv-stage" aria-label="Galeria da peça">
      <span class="esv-stage-brand" aria-hidden="true">esméra</span>

      {fullscreen
        ? (
          <button
            class="esv-stage-exit"
            type="button"
            onClick={() => onFullscreenChange(false)}
          >
            <span>Sair da tela cheia</span>
            <svg
              aria-hidden="true"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )
        : (
          <button
            class="esv-stage-icon"
            type="button"
            title="Galeria em tela cheia (F)"
            aria-label="Expandir galeria"
            onClick={() => onFullscreenChange(true)}
          >
            <ExpandIcon />
          </button>
        )}

      {total > 1 && (
        <div class="esv-stage-thumbs" role="group" aria-label="Fotos da peça">
          {images.map((thumb, index) => (
            <button
              key={thumb.src}
              type="button"
              class={index === activeIndex ? "is-active" : undefined}
              aria-label={`Foto ${index + 1} de ${total}`}
              aria-current={index === activeIndex ? "true" : undefined}
              onClick={() => onIndexChange(index)}
            >
              <img
                src={optimizePayloadMediaURL(thumb.src, 480)}
                alt=""
                width={52}
                height={52}
                loading="lazy"
                decoding="async"
              />
            </button>
          ))}
        </div>
      )}

      {total > 1 && (
        <>
          <button
            class="esv-stage-arrow is-prev"
            type="button"
            aria-label="Foto anterior"
            onClick={() => go(-1)}
          >
            <ChevronIcon direction="previous" />
          </button>
          <button
            class="esv-stage-arrow is-next"
            type="button"
            aria-label="Próxima foto"
            onClick={() => go(1)}
          >
            <ChevronIcon direction="next" />
          </button>
        </>
      )}

      <div
        ref={viewportRef}
        class={`esv-stage-viewport${zoom > 1.01 ? " is-zoomed" : ""}${
          dragging ? " is-dragging" : ""
        }`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <div ref={imageRef} class="esv-stage-frame">
          <img
            key={image.src}
            class="esv-stage-image"
            src={showFull
              ? image.fullSrc
              : optimizePayloadMediaURL(image.src, 1600)}
            srcSet={showFull ? undefined : stageSrcSet(image)}
            sizes="(max-width: 960px) 100vw, calc(100vw - 440px)"
            alt={image.alt}
            width={1500}
            height={1000}
            draggable={false}
            decoding="async"
            {...{ fetchPriority: "high" }}
          />
        </div>
      </div>

      <div
        class="esv-stage-bar"
        role="group"
        aria-label="Controles da galeria"
      >
        {total > 1 && (
          <>
            <span class="esv-stage-counter" aria-live="polite">
              <span class="esv-stage-current">
                {twoDigits(activeIndex + 1)}
              </span>
              <span class="esv-stage-sep" aria-hidden="true">/</span>
              <span class="esv-sr-only">de</span>
              <span class="esv-stage-total">{twoDigits(total)}</span>
            </span>
            <span class="esv-stage-divider" aria-hidden="true" />
          </>
        )}
        <div class="esv-stage-zoom">
          <button
            class="esv-stage-zoom-btn"
            type="button"
            aria-label="Reduzir zoom"
            disabled={zoom <= MIN_SCALE}
            onClick={() => zoomTo(cam.current.targetScale - 0.5)}
          >
            <ZoomIcon />
          </button>
          <button
            class={`esv-stage-readout${zoom > 1.01 ? " is-active" : ""}`}
            type="button"
            title="Restaurar para 100%"
            aria-label={`Zoom em ${Math.round(zoom * 100)}%. Restaurar`}
            onClick={() => zoomTo(1)}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            class="esv-stage-zoom-btn"
            type="button"
            aria-label="Ampliar zoom"
            disabled={zoom >= MAX_SCALE}
            onClick={() => zoomTo(cam.current.targetScale + 0.5)}
          >
            <ZoomIcon plus />
          </button>
        </div>
      </div>
    </section>
  );
}
