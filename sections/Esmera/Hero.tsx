import { ImageWidget } from "apps/admin/widgets.ts";
import Arrow from "../../components/esmera/Arrow.tsx";
import { EsmeraPicture } from "../../components/esmera/ResponsiveMedia.tsx";
import { mergeDefined } from "../../lib/esmera/editorialProps.ts";
import {
  loadResolvedHome,
  type ResolvedHome,
} from "../../lib/esmera/homeData.ts";
import HeroCarousel from "../../islands/HeroCarousel.tsx";

export interface HeroSlide {
  desktopImage: ImageWidget;
  mobileImage?: ImageWidget;
  alt: string;
  statement: string;
  cta?: { label: string; href: string; external?: boolean } | null;
}

export interface Props {
  mode?: "single" | "carousel";
  slides?: HeroSlide[];
  autoplay?: boolean;
  autoplaySeconds?: number;
  overlay?: 10 | 20 | 30;
  focalPoint?: "left" | "center" | "right";
  /** Linha curta acima do título (protótipo, Fase 4). */
  kicker?: string;
  /** Nota factual no canto inferior esquerdo, só no desktop. */
  meta?: string;
}

export const loader = async (props: Props) => ({
  ...props,
  resolvedHome: await loadResolvedHome(),
});

/** Abertura em tela cheia: foto, véu leve e título no canto inferior direito. */
function Slide(
  { slide, priority = false, kicker, meta }: {
    slide: HeroSlide;
    priority?: boolean;
    kicker?: string;
    meta?: string;
  },
) {
  return (
    <>
      <div class="esh-hero-media">
        <EsmeraPicture
          class="esh-hero-picture"
          desktopSrc={slide.desktopImage}
          mobileSrc={slide.mobileImage}
          alt={slide.alt}
          desktopWidth={1800}
          desktopHeight={1200}
          mobileWidth={900}
          mobileHeight={1125}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          preload={priority}
          fetchPriority={priority ? "high" : "low"}
        />
      </div>
      <div class="esh-hero-scrim" aria-hidden="true" />
      <div class="esh-hero-content">
        {kicker && <p class="esh-hero-kicker">{kicker}</p>}
        <h1 id="esv-hero-title" class="esh-hero-title">
          {slide.statement.split(/\n+/).filter(Boolean).map((line) => (
            <span class="esh-hero-line">{line}</span>
          ))}
        </h1>
        {meta && <p class="esh-hero-meta">{meta}</p>}
        {slide.cta && (
          <a class="esh-hero-cta" href={slide.cta.href}>
            {slide.cta.label} <Arrow size={13} direction="right" />
          </a>
        )}
      </div>
    </>
  );
}

export default function Hero(
  props: Props & { resolvedHome?: ResolvedHome },
) {
  if (props.resolvedHome?.hero === null) return null;
  const { resolvedHome, ...editorialProps } = props;
  const payloadControlsHero =
    resolvedHome?.sources.hero === "payload_override" ||
    resolvedHome?.sources.hero === "stale_payload";
  const source = payloadControlsHero
    ? mergeDefined<Props>(editorialProps, resolvedHome?.hero ?? {})
    : mergeDefined<Props>(resolvedHome?.hero, editorialProps);
  const {
    mode = "single",
    slides = [],
    autoplay = false,
    autoplaySeconds = 6,
    overlay = 20,
    focalPoint = "right",
    kicker,
    meta,
  } = source;
  const activeSlides = slides.slice(0, 5);
  if (activeSlides.length === 0) return null;
  if (mode === "carousel" && activeSlides.length > 1) {
    return (
      <HeroCarousel
        slides={activeSlides}
        autoplay={autoplay}
        autoplaySeconds={autoplaySeconds}
        overlay={overlay}
        focalPoint={focalPoint}
      />
    );
  }
  return (
    <section
      class={`esh-hero is-focal-${focalPoint}`}
      aria-labelledby="esv-hero-title"
    >
      <Slide
        slide={activeSlides[0]}
        priority
        kicker={kicker}
        meta={meta}
      />
    </section>
  );
}
