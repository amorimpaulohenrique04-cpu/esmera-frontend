import { asset } from "$fresh/runtime.ts";
import Arrow from "../../components/esmera/Arrow.tsx";

/**
 * Bloco da coleção Presenteáveis na home. Substitui o pop-up que abria
 * sozinho na primeira visita (aprovado na Fase 1 do redesign); usa a mesma
 * foto e o mesmo texto.
 * Fase 5: painel do par final da home (ao lado do sob medida). A foto fica
 * limpa, sem caixa por cima; título e link vêm abaixo dela, no grid.
 */
export default function GiftInvitation() {
  return (
    <article
      id="presenteaveis"
      class="esh-pair-gift"
      aria-labelledby="esv-gifts-title"
    >
      <a
        class="esh-pair-gift-media"
        href="/colecao/presenteaveis"
        tabIndex={-1}
        aria-hidden="true"
        data-motion="media-reveal"
      >
        <img
          src={asset("/presenteaveis-popup.webp")}
          alt=""
          width={1448}
          height={1086}
          loading="lazy"
          decoding="async"
        />
      </a>
      <div class="esh-pair-gift-copy" data-motion="reveal">
        <div>
          <p class="esv-kicker">Coleção</p>
          <h2 id="esv-gifts-title">Presenteáveis</h2>
          <p>
            Peças especiais para presentear com significado e exclusividade.
          </p>
        </div>
        <a class="esv-text-link" href="/colecao/presenteaveis">
          Ver a coleção <Arrow size={13} />
        </a>
      </div>
    </article>
  );
}
