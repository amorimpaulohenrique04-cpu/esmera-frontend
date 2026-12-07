import { asset } from "$fresh/runtime.ts";
import Arrow from "../../components/esmera/Arrow.tsx";

/**
 * Bloco da coleção Presenteáveis na home. Substitui o pop-up que abria
 * sozinho na primeira visita (aprovado na Fase 1 do redesign); usa a mesma
 * foto e o mesmo texto. Fase 4: bloco dividido claro, foto à direita.
 */
export default function GiftInvitation() {
  return (
    <section
      id="presenteaveis"
      class="esh-split-section"
      aria-labelledby="esv-gifts-title"
    >
      <div class="esv-shell">
        <div class="esh-split is-light is-reversed">
          <figure class="esh-split-media" data-motion="media-reveal">
            <img
              src={asset("/presenteaveis-popup.webp")}
              alt="Mão segurando uma caixa verde da Esméra com laço dourado e cartão"
              width={1448}
              height={1086}
              loading="lazy"
              decoding="async"
            />
          </figure>
          <div class="esh-split-copy" data-motion="reveal">
            <p class="esv-kicker">Coleção</p>
            <h2 id="esv-gifts-title">Presenteáveis</h2>
            <p>
              Peças especiais para presentear com significado e exclusividade.
            </p>
            <a class="esv-text-link" href="/colecao/presenteaveis">
              Ver a coleção <Arrow size={13} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
