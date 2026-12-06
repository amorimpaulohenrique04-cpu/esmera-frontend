/**
 * Enquadramento da foto de capa no card 3:2.
 *
 * As capas chegam em 3:2 (algumas um pouco mais altas). O card usa
 * `object-fit: cover`, centrado.
 * Por peça dá para:
 *   - mover o ponto de foco (`position`, ex. "35% 50%");
 *   - manter a foto inteira (`fit: "contain"`), quando o recorte cortaria a
 *     peça.
 */
export interface CardFocus {
  fit: "cover" | "contain";
  position: string;
}

const DEFAULT_FOCUS: CardFocus = { fit: "cover", position: "50% 50%" };

/**
 * slug → ajuste. Com o card em 3:2 (o formato das capas) nenhuma peça é
 * cortada; a exceção é a única capa vertical do catálogo. A auditoria do
 * recorte 4:5 (59 peças cortadas) está em redesign/fase-2-relatorio.md.
 */
export const CARD_FOCUS: Record<string, Partial<CardFocus>> = {
  // Capa vertical (1200×1696): no 3:2 o recorte cortaria a composição.
  "saboneteira-em-barra-esmeralda-composicao-g": { fit: "contain" },
};

export function cardFocus(slug: string): CardFocus {
  return { ...DEFAULT_FOCUS, ...CARD_FOCUS[slug] };
}
