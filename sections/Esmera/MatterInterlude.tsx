import { ImageWidget } from "apps/admin/widgets.ts";
import { EsmeraPicture } from "../../components/esmera/ResponsiveMedia.tsx";
import { mergeDefined } from "../../lib/esmera/editorialProps.ts";
import {
  loadResolvedHome,
  type ResolvedHome,
} from "../../lib/esmera/homeData.ts";

export interface Props {
  image?: ImageWidget;
  mobileImage?: ImageWidget;
  imageAlt?: string;
  material?: string;
  location?: string;
  /** @format textarea */
  title?: string;
  focalPoint?: "left" | "center" | "right";
}

export const loader = async (props: Props) => ({
  ...props,
  resolvedHome: await loadResolvedHome(),
});

export default function MatterInterlude(
  props: Props & { resolvedHome?: ResolvedHome },
) {
  if (props.resolvedHome?.matterInterlude === null) return null;
  const { resolvedHome, ...editorialProps } = props;
  const source = mergeDefined<Props>(
    resolvedHome?.matterInterlude,
    editorialProps,
  );
  const {
    image = "",
    mobileImage,
    imageAlt =
      "Macro de superfície mineral revelando textura, densidade e irregularidade",
    material = "Matéria mineral",
    location = "",
    title = "Formada lentamente.\nTransformada uma vez.",
    focalPoint = "center",
  } = source;
  if (!image) return null;
  const meta = ["Matéria", material, location].filter(Boolean).join(" · ");

  return (
    <section
      id="matter"
      class={`esh-band is-focal-${focalPoint}`}
      aria-labelledby="esv-matter-interlude-title"
    >
      <div class="esh-band-media">
        <EsmeraPicture
          class="esh-band-picture"
          desktopSrc={image}
          mobileSrc={mobileImage}
          alt={imageAlt}
          desktopWidth={1920}
          desktopHeight={1280}
          mobileWidth={900}
          mobileHeight={1200}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div class="esh-hero-scrim" aria-hidden="true" />
      <div class="esh-band-content" data-motion="reveal">
        <p class="esh-hero-kicker">{meta}</p>
        <h2 id="esv-matter-interlude-title" class="esh-band-title">
          {title}
        </h2>
      </div>
    </section>
  );
}
