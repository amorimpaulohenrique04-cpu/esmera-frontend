import ObjectCard, { repeatedTitleDetails } from "./ObjectCard.tsx";
import HomeShelfTabs from "../../islands/HomeShelfTabs.tsx";
import type { HomeAmbient } from "../../lib/esmera/homeAmbients.ts";

export interface Props {
  ambients: HomeAmbient[];
}

/**
 * Segunda vitrine da home (Fase 5): curadoria por ambiente. Os painéis
 * vêm prontos do servidor, quatro peças cada; a ilha de abas só alterna
 * qual painel aparece e o link "ver a coleção".
 */
export default function HomeAmbients({ ambients }: Props) {
  if (ambients.length === 0) return null;
  return (
    <section
      id="ambientes"
      class="esh-ambient-section"
      aria-labelledby="esh-ambient-title"
    >
      <div class="esv-shell">
        <header class="esh-ambient-head">
          <p class="esv-kicker">Curadoria</p>
          <h2 id="esh-ambient-title" class="esh-ambient-title">
            Para cada ambiente.
          </h2>
        </header>
        <HomeShelfTabs
          label="Ambientes"
          tabs={ambients.map((ambient) => ({
            panelId: `ambient-${ambient.id}`,
            label: ambient.label,
            href: ambient.href,
            linkLabel: `Explorar ${ambient.label}`,
          }))}
        />
        <div class="esh-shelf-stage">
          {ambients.map((ambient, index) => {
            const details = repeatedTitleDetails(ambient.items);
            return (
              <div
                key={ambient.id}
                id={`ambient-${ambient.id}`}
                class="esh-shelf-panel"
                role="tabpanel"
                aria-labelledby={`ambient-${ambient.id}-tab`}
                hidden={index !== 0}
              >
                <div class="esv-product-shelf esh-grid is-cols-4" role="list">
                  {ambient.items.map((item, order) => (
                    <ObjectCard
                      key={item.id}
                      item={item}
                      motionOrder={order}
                      detail={details.get(item.id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
