import { useState } from "preact/hooks";
import {
  optimizePayloadMediaURL,
  payloadMediaSrcSet,
} from "../lib/esmera/mediaVariant.ts";

export interface DirectoryItem {
  label: string;
  href: string;
  text?: string;
  image: string;
  alt: string;
  /** Texto curto à direita do nome; sem ele, "Ver peças →". */
  meta?: string;
}

export interface Props {
  eyebrow: string;
  title: string;
  items: DirectoryItem[];
}

/**
 * Índice da home (protótipo): lista numerada à esquerda; passar o mouse
 * ou o foco por um item troca a foto à direita. Fase 5: lista as
 * coleções por pedra, com o número de peças de cada uma.
 * As fotos ficam empilhadas e trocam por opacidade, sem recarregar.
 */
export default function HomeDirectory({ eyebrow, title, items }: Props) {
  const [active, setActive] = useState(0);
  if (items.length === 0) return null;
  const current = items[Math.min(active, items.length - 1)];

  return (
    <div class="esh-directory">
      <div class="esh-directory-left">
        <div>
          <p class="esv-kicker">{eyebrow}</p>
          <h2 id="esh-directory-title" class="esh-directory-title">{title}</h2>
        </div>
        <ul class="esh-directory-list">
          {items.map((item, index) => (
            <li
              key={item.href}
              data-motion="reveal"
              data-motion-order={String(index)}
            >
              <a
                class={`esh-directory-item${
                  index === active ? " is-current" : ""
                }`}
                href={item.href}
                onPointerEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
              >
                <span class="esh-directory-num" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span class="esh-directory-name">{item.label}</span>
                <span class="esh-directory-meta">
                  {item.meta ?? "Ver peças →"}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <figure class="esh-directory-preview" aria-hidden="true">
        {items.map((item, index) => (
          <img
            key={item.href}
            class={index === active ? "is-current" : undefined}
            src={optimizePayloadMediaURL(item.image, 1200)}
            srcSet={payloadMediaSrcSet(item.image, 1600) || undefined}
            sizes="(max-width: 899px) 100vw, 55vw"
            alt=""
            loading="lazy"
            decoding="async"
            width={1200}
            height={1380}
          />
        ))}
        <figcaption class="esh-directory-caption">
          {String(Math.min(active, items.length - 1) + 1).padStart(2, "0")}
          {" · "}
          {current.label}
        </figcaption>
      </figure>
    </div>
  );
}
