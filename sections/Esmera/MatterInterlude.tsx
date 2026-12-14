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

  // Fase 5: manifesto em calcário, sem véu nem fundo chapado. O texto fica
  // à esquerda e a foto da pedra bruta ganha o espaço maior à direita.
  return (
    <section
      id="matter"
      class={`esh-manifesto is-focal-${focalPoint}`}
      aria-labelledby="esv-matter-interlude-title"
    >
      <div class="esv-shell esh-manifesto-grid">
        <div class="esh-manifesto-copy" data-motion="reveal">
          <p class="esv-kicker">{meta}</p>
          <h2 id="esv-matter-interlude-title" class="esh-manifesto-title">
            {title}
          </h2>
        </div>
        <figure class="esh-manifesto-media" data-motion="media-reveal">
          <EsmeraPicture
            class="esh-manifesto-picture"
            desktopSrc={image}
            mobileSrc={mobileImage}
            alt={imageAlt}
            desktopWidth={1600}
            desktopHeight={1200}
            mobileWidth={900}
            mobileHeight={1125}
            loading="lazy"
            decoding="async"
          />
        </figure>
      </div>
    </section>
  );
}
