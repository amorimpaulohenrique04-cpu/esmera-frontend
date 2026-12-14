import { useEffect, useRef, useState } from "preact/hooks";
import QuickBuyPanel, {
  type QuickBuyRequest,
} from "../components/esmera/QuickBuyPanel.tsx";
import ProductActions from "./ProductActions.tsx";
import { loadFullProduct } from "../lib/esmera/fullProduct.ts";
import {
  optimizePayloadMediaURL,
  payloadMediaSrcSet,
} from "../lib/esmera/mediaVariant.ts";
import type {
  GiftFamily,
  GiftLineViewModel,
  GiftPiece,
} from "../lib/esmera/giftLine.ts";
import type { StorefrontMediaV2 } from "../lib/esmera/storefront.ts";

export interface Props {
  line: GiftLineViewModel;
  cover?: StorefrontMediaV2 | null;
  fallbackCover: string;
  whatsappHref?: string;
}

const NUMBER_WORDS = [
  "",
  "um",
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
  "dez",
  "onze",
  "doze",
];
const FEMININE: Record<string, string> = { um: "uma", dois: "duas" };

function inWords(count: number, feminine = false): string {
  const word = NUMBER_WORDS[count];
  if (!word) return String(count);
  return feminine ? FEMININE[word] ?? word : word;
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);
}

function pad(index: number): string {
  return String(index + 1).padStart(2, "0");
}

function chapterId(family: GiftFamily): string {
  return family.key
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function chapterEyebrow(family: GiftFamily): string {
  const count = family.pieces.length;
  if (family.format === "selector") {
    return `${capitalize(inWords(count, true))} escalas`;
  }
  if (family.format === "twins") return "Dois formatos";
  if (family.format === "grid") return `${capitalize(inWords(count))} peças`;
  return family.eyebrow ?? family.name;
}

function familySummary(family: GiftFamily): string {
  const count = family.pieces.length;
  if (family.format === "selector") {
    return `a série ${family.name} em ${inWords(count, true)} escalas`;
  }
  if (family.format === "twins") return `${family.name} em dois formatos`;
  if (family.format === "grid") {
    return `${family.name} em ${inWords(count)} peças`;
  }
  return family.eyebrow ? `${family.name} (${family.eyebrow})` : family.name;
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

function withPeriod(text: string | null): string | null {
  if (!text) return null;
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

function installmentShort(piece: GiftPiece): string | null {
  return piece.installment?.replace(/^ou\s+/, "") ?? null;
}

function indexName(family: GiftFamily, piece: GiftPiece): string {
  return family.format === "twins"
    ? `${family.name} — ${piece.label}`
    : piece.title;
}

function indexSeries(family: GiftFamily, piece: GiftPiece): string {
  const size = piece.sizeCode ? `Tamanho ${piece.sizeCode} · ` : "";
  return `${size}${family.name}`;
}

function Photo(
  { media, sizes, alt, class: className, eager = false }: {
    media: StorefrontMediaV2;
    sizes: string;
    alt: string;
    class?: string;
    eager?: boolean;
  },
) {
  return (
    <img
      class={className}
      src={optimizePayloadMediaURL(media.url, 1200)}
      srcSet={payloadMediaSrcSet(media.url, 2000) || undefined}
      sizes={sizes}
      alt={alt}
      width={media.width ?? 1800}
      height={media.height ?? 1200}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}

/** Foto da peça com troca no hover; o clique abre o modal da peça. */
function Media(
  { piece, sizes, class: className = "" }: {
    piece: GiftPiece;
    sizes: string;
    class?: string;
  },
) {
  return (
    <div class={`editorial-media ${className}`.trim()}>
      {piece.image && (
        <Photo
          class="view-layer primary"
          media={piece.image}
          sizes={sizes}
          alt={piece.image.alt || piece.title}
        />
      )}
      {piece.alternateImage && (
        <Photo
          class="view-layer secondary"
          media={piece.alternateImage}
          sizes={sizes}
          alt=""
        />
      )}
      <ProductActions
        productId={piece.id}
        productTitle={piece.title}
        product={piece.modalProduct}
        presentation="media"
      />
    </div>
  );
}

export default function GiftEdition(
  { line, cover, fallbackCover, whatsappHref = "" }: Props,
) {
  const families = line.families;
  const pieces = families.flatMap((family) => family.pieces);
  const total = pieces.length;
  const [selected, setSelected] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      families.map((family) => [family.key, family.initialIndex]),
    )
  );
  const [activeChapter, setActiveChapter] = useState(
    families[0] ? chapterId(families[0]) : "indice",
  );
  const [quick, setQuick] = useState<QuickBuyRequest | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const quickId = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const chapters = [
    ...families.map((family) => ({
      id: chapterId(family),
      label: family.name,
    })),
    { id: "indice", label: `Os ${total} presentes` },
  ];

  const openQuick = async (piece: GiftPiece, origin: HTMLElement) => {
    if (busy) return;
    setBusy(piece.slug);
    try {
      const full = await loadFullProduct(piece.slug);
      if (full) {
        quickId.current += 1;
        setQuick({ product: full, origin, id: quickId.current });
      }
    } finally {
      setBusy(null);
    }
  };

  // Capítulo ativo na faixa sticky, pela posição de leitura.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = (globalThis.innerHeight || 800) * 0.35;
      let current = chapters[0]?.id ?? "indice";
      for (const chapter of chapters) {
        const element = document.getElementById(chapter.id);
        if (element && element.getBoundingClientRect().top <= line) {
          current = chapter.id;
        }
      }
      setActiveChapter(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    globalThis.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      globalThis.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // Fade-up sutil por capítulo (só com JS; sem JS tudo fica visível).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !("IntersectionObserver" in globalThis)) return;
    if (globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const sections = Array.from(
      root.querySelectorAll<HTMLElement>(".chapter-section"),
    ).filter((section) =>
      section.getBoundingClientRect().top > globalThis.innerHeight
    );
    sections.forEach((section) => section.classList.add("reveal-ready"));
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08 });
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const heroImage = cover?.url
    ? optimizePayloadMediaURL(cover.url, 1200)
    : fallbackCover;
  const lead = `Uma coleção fechada de ${
    inWords(total)
  } objetos pensados para o ritual de presentear — ${
    joinList(families.map(familySummary))
  }.`;

  const buyLabel = (piece: GiftPiece, text: string) =>
    busy === piece.slug ? "Abrindo…" : text;

  const buyButton = (
    piece: GiftPiece,
    text: string,
    className = "btn-emerald",
  ) =>
    piece.isPurchasable
      ? (
        <button
          type="button"
          class={className}
          aria-busy={busy === piece.slug}
          aria-label={`Adicionar ${piece.title} ao carrinho`}
          onClick={(event) => openQuick(piece, event.currentTarget)}
        >
          {buyLabel(piece, text)}
        </button>
      )
      : (
        <a class={className} href={`/produto/${piece.slug}`}>
          Consultar peça
        </a>
      );

  const renderSelector = (family: GiftFamily, index: number) => {
    const active = family.pieces[selected[family.key] ?? family.initialIndex] ??
      family.pieces[0];
    const desc = [withPeriod(family.eyebrow), family.phrase].filter(Boolean)
      .join(" ");
    return (
      <section
        class={`chapter-section ${index % 2 ? "bg-deep" : "bg-sand"}${
          index === 0 ? " no-border" : ""
        }`}
        id={chapterId(family)}
        key={family.key}
      >
        <div class="container luz-spread">
          <div class="luz-stage-wrap">
            <div class="luz-stage">
              <div class="luz-stage-view" key={active.id}>
                {active.image && (
                  <Photo
                    class="luz-layer primary"
                    media={active.image}
                    sizes="(max-width: 1023px) calc(100vw - 48px), 54vw"
                    alt={active.image.alt || active.title}
                  />
                )}
                {active.alternateImage && (
                  <Photo
                    class="luz-layer secondary"
                    media={active.alternateImage}
                    sizes="(max-width: 1023px) calc(100vw - 48px), 54vw"
                    alt=""
                  />
                )}
                <ProductActions
                  productId={active.id}
                  productTitle={active.title}
                  product={active.modalProduct}
                  presentation="media"
                />
              </div>
            </div>
            <div class="luz-stage-caption">
              <span>
                {active.sizeCode
                  ? `${active.label} · Tamanho ${active.sizeCode}`
                  : active.label}
              </span>
              {active.price && (
                <span class="tabular">
                  {active.installment
                    ? `${active.price} · ${active.installment}`
                    : active.price}
                </span>
              )}
            </div>
          </div>

          <div class="luz-copy">
            <p class="eyebrow">
              Capítulo {pad(index)} · {chapterEyebrow(family)}
            </p>
            <h2 class="chapter-title">{family.name}.</h2>
            {desc && <p class="chapter-desc">{desc}</p>}

            <div
              class="scale-selector"
              role="radiogroup"
              aria-label={`Escolher tamanho de ${family.name}`}
            >
              {family.pieces.map((piece, pieceIndex) => {
                const isActive = piece.id === active.id;
                return (
                  <button
                    key={piece.id}
                    type="button"
                    class={`scale-row${isActive ? " is-active" : ""}`}
                    role="radio"
                    aria-checked={isActive}
                    onClick={() =>
                      setSelected((current) => ({
                        ...current,
                        [family.key]: pieceIndex,
                      }))}
                  >
                    <span class="scale-badge">
                      {piece.sizeCode ?? pad(pieceIndex)}
                    </span>
                    <span>
                      <span class="scale-name">{piece.label}</span>
                      {piece.phrase && (
                        <span class="scale-note">{piece.phrase}</span>
                      )}
                    </span>
                    <span class="scale-price-col tabular">
                      {piece.price && (
                        <span class="scale-price">{piece.price}</span>
                      )}
                      {installmentShort(piece) && (
                        <span class="scale-inst">
                          {installmentShort(piece)}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div class="chapter-actions">
              {buyButton(
                active,
                `Adicionar ao carrinho${
                  active.price ? ` · ${active.price}` : ""
                }`,
              )}
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderTwins = (family: GiftFamily, index: number) => (
    <section
      class={`chapter-section ${index % 2 ? "bg-deep" : "bg-sand"}${
        index === 0 ? " no-border" : ""
      }`}
      id={chapterId(family)}
      key={family.key}
    >
      <div class="container">
        <div class="chapter-head-split">
          <div>
            <p class="eyebrow">
              Capítulo {pad(index)} · {chapterEyebrow(family)}
            </p>
            <h2 class="chapter-title">{family.name}.</h2>
          </div>
          {family.eyebrow && (
            <p class="chapter-desc">{withPeriod(family.eyebrow)}</p>
          )}
        </div>

        <div class="duet-grid">
          {family.pieces.map((piece, pieceIndex) => (
            <article
              class={`duet-card${pieceIndex % 2 ? " is-offset" : ""}`}
              key={piece.id}
            >
              <Media
                piece={piece}
                sizes="(max-width: 1023px) calc(100vw - 48px), 46vw"
              />
              <div class="duet-info">
                <div>
                  <p class="duet-size-tag">{piece.label}</p>
                  <h3 class="duet-name">{family.name}</h3>
                </div>
                {piece.price && (
                  <div class="duet-price-box tabular">
                    <span class="duet-price">{piece.price}</span>
                    {piece.installment && (
                      <span class="duet-installments">
                        {piece.installment}
                      </span>
                    )}
                  </div>
                )}
              </div>
              {piece.phrase && <p class="duet-desc">{piece.phrase}</p>}
              <div class="chapter-actions">
                {buyButton(piece, "Adicionar ao carrinho")}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );

  const renderSolo = (family: GiftFamily, index: number) => {
    const piece = family.pieces[0];
    return (
      <section
        class={`chapter-section ${index % 2 ? "bg-deep" : "bg-sand"}${
          index === 0 ? " no-border" : ""
        }`}
        id={chapterId(family)}
        key={family.key}
      >
        <div
          class={`container brisa-spread${
            family.mirrored ? " is-mirrored" : ""
          }`}
        >
          <div>
            <p class="eyebrow">
              Capítulo {pad(index)} · {chapterEyebrow(family)}
            </p>
            <h2 class="chapter-title brisa-title">{family.name}.</h2>
            {piece.phrase && <p class="chapter-desc">{piece.phrase}</p>}

            {piece.composition && (
              <div class="brisa-specs">
                <div class="brisa-spec-row">
                  <span class="brisa-spec-label">Composição</span>
                  <span>{piece.composition}</span>
                </div>
              </div>
            )}

            {piece.price && (
              <div class="brisa-price-banner tabular">
                <span class="brisa-price">{piece.price}</span>
                {piece.installment && (
                  <span class="brisa-inst">{piece.installment}</span>
                )}
              </div>
            )}

            <div class="chapter-actions">
              {buyButton(piece, "Adicionar ao carrinho")}
            </div>
          </div>

          <Media
            piece={piece}
            class="is-flush"
            sizes="(max-width: 1023px) calc(100vw - 48px), 52vw"
          />
        </div>
      </section>
    );
  };

  const renderGrid = (family: GiftFamily, index: number) => (
    <section
      class={`chapter-section ${index % 2 ? "bg-deep" : "bg-sand"}${
        index === 0 ? " no-border" : ""
      }`}
      id={chapterId(family)}
      key={family.key}
    >
      <div class="container">
        <div class="chapter-head-split">
          <div>
            <p class="eyebrow">
              Capítulo {pad(index)} · {chapterEyebrow(family)}
            </p>
            <h2 class="chapter-title">{family.name}.</h2>
          </div>
          {family.eyebrow && (
            <p class="chapter-desc">{withPeriod(family.eyebrow)}</p>
          )}
        </div>
        <div class="gift-grid">
          {family.pieces.map((piece) => (
            <article class="duet-card" key={piece.id}>
              <Media
                piece={piece}
                sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) 46vw, 30vw"
              />
              <div class="duet-info">
                <div>
                  <h3 class="duet-name">{piece.label}</h3>
                </div>
                {piece.price && (
                  <div class="duet-price-box tabular">
                    <span class="duet-price">{piece.price}</span>
                    {piece.installment && (
                      <span class="duet-installments">
                        {piece.installment}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div class="chapter-actions">
                {buyButton(piece, "Adicionar ao carrinho")}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );

  const renderFamily = (family: GiftFamily, index: number) => {
    if (family.format === "selector") return renderSelector(family, index);
    if (family.format === "twins") return renderTwins(family, index);
    if (family.format === "solo") return renderSolo(family, index);
    return renderGrid(family, index);
  };

  const indexChapter = families.length;

  return (
    <>
      <div class="esm-gift" ref={rootRef}>
        <section class="capsule-hero" id="topo">
          <div class="container hero-grid">
            <div>
              <p class="eyebrow eyebrow-light">
                Edição Cápsula de Natal · {total} Presentes
              </p>
              <h1 class="hero-title">
                Presentes de luz<br />que permanecem.
              </h1>
              <p class="hero-lead">{lead}</p>
              <div class="hero-cta-row">
                {chapters[0] && (
                  <a href={`#${chapters[0].id}`} class="btn-sand">
                    Explorar a edição <span aria-hidden="true">↓</span>
                  </a>
                )}
                <a href="#indice" class="hero-index-link">
                  Ver os {total} presentes
                </a>
              </div>
            </div>

            <div class="hero-artwork">
              <img
                src={heroImage}
                alt={cover?.alt ||
                  "Mãos seguram a caixa verde da Esméra, com abelha na tampa, fita dourada e cartão de presente"}
                width={cover?.width ?? 1448}
                height={cover?.height ?? 1086}
                decoding="async"
                {...{ fetchPriority: "high" }}
              />
            </div>
          </div>
        </section>

        <nav class="chapter-nav-bar" aria-label="Capítulos da edição">
          <div class="chapter-nav-inner">
            <div class="chapter-links">
              {chapters.map((chapter, index) => (
                <a
                  key={chapter.id}
                  href={`#${chapter.id}`}
                  class={`chapter-link${
                    activeChapter === chapter.id ? " is-active" : ""
                  }`}
                  aria-current={activeChapter === chapter.id
                    ? "location"
                    : undefined}
                >
                  <span class="chapter-link-num tabular">{pad(index)}</span>
                  {chapter.label}
                </a>
              ))}
            </div>
            <span class="chapter-meta-note">Até 5x sem juros</span>
          </div>
        </nav>

        {families.map(renderFamily)}

        <section
          class={`chapter-section ${indexChapter % 2 ? "bg-deep" : "bg-sand"}`}
          id="indice"
        >
          <div class="container">
            <div class="chapter-head-split is-compact">
              <div>
                <p class="eyebrow">
                  Capítulo {pad(indexChapter)} · Índice completo
                </p>
                <h2 class="chapter-title">Todos os presentes da edição.</h2>
              </div>
              <p class="chapter-desc">
                Compare escalas e valores em uma única leitura e leve cada peça
                para o carrinho.
              </p>
            </div>

            <div class="index-list">
              {families.flatMap((family) =>
                family.pieces.map((piece) => (
                  <div class="index-row" key={piece.id}>
                    <div class="index-thumb">
                      {piece.image && (
                        <Photo
                          media={piece.image}
                          sizes="92px"
                          alt=""
                        />
                      )}
                      <ProductActions
                        productId={piece.id}
                        productTitle={piece.title}
                        product={piece.modalProduct}
                        presentation="media"
                      />
                    </div>
                    <div>
                      <h3 class="index-name">{indexName(family, piece)}</h3>
                      <p class="index-series">{indexSeries(family, piece)}</p>
                      {piece.price && (
                        <p class="index-mobile-price tabular">
                          {installmentShort(piece)
                            ? `${piece.price} · ${installmentShort(piece)}`
                            : piece.price}
                        </p>
                      )}
                    </div>
                    <span class="index-inst tabular">
                      {piece.installment ?? ""}
                    </span>
                    <span class="index-price tabular">{piece.price ?? ""}</span>
                    {buyButton(piece, "Adicionar", "index-add-btn")}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section
          class={`chapter-section ${
            (indexChapter + 1) % 2 ? "bg-deep" : "bg-sand"
          }`}
          id="gesto"
        >
          <div class="container">
            <div class="chapter-head-split is-flush">
              <div>
                <p class="eyebrow">O gesto de presentear</p>
                <h2 class="chapter-title">
                  Para quem fica.<br />Feito para permanecer.
                </h2>
              </div>
              <div>
                <p class="chapter-desc gesto-desc">
                  Para listas de fim de ano, presentes corporativos ou vários
                  destinatários, a curadoria da Esméra atende pelo WhatsApp.
                </p>
                {whatsappHref && (
                  <a
                    class="btn-ghost"
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Falar com a curadoria <span aria-hidden="true">→</span>
                  </a>
                )}
              </div>
            </div>

            <div class="gift-pillars">
              <div>
                <p class="pillar-num tabular">01</p>
                <h3 class="pillar-title">Pedra natural</h3>
                <p class="pillar-text">
                  Peças autorais em pedra natural, pensadas para permanecer
                  muito depois da data.
                </p>
              </div>
              <div>
                <p class="pillar-num tabular">02</p>
                <h3 class="pillar-title">Até 5x sem juros</h3>
                <p class="pillar-text">
                  Cada presente da edição pode ser parcelado em até cinco vezes
                  sem juros.
                </p>
              </div>
              <div>
                <p class="pillar-num tabular">03</p>
                <h3 class="pillar-title">Atendimento pelo WhatsApp</h3>
                <p class="pillar-text">
                  A curadoria confirma disponibilidade e detalhes finais de cada
                  pedido.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
      <QuickBuyPanel
        request={quick}
        inertSelectors={[".esv-header", "footer", ".esm-gift"]}
      />
    </>
  );
}
