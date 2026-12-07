import Arrow from "./Arrow.tsx";
import ObjectCard from "./ObjectCard.tsx";
import type { StorefrontProductV2 } from "../../lib/esmera/storefront.ts";

export interface Props {
  products: StorefrontProductV2[];
}

/** Faixa de quatro peças recém-chegadas ao catálogo (protótipo, Fase 4). */
export default function HomeArrivals({ products }: Props) {
  const items = products.slice(0, 4);
  if (items.length < 4) return null;
  return (
    <section class="esh-strip-section" aria-labelledby="esh-arrivals-title">
      <div class="esv-shell">
        <div class="esh-section-bar">
          <h2 id="esh-arrivals-title">Recém-chegadas · Novas peças</h2>
          <a class="esv-text-link" href="/colecao?sort=newest">
            Ver todas as peças <Arrow size={13} />
          </a>
        </div>
        <div class="esv-product-shelf esh-strip" role="list">
          {items.map((item, index) => (
            <ObjectCard key={item.id} item={item} motionOrder={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
