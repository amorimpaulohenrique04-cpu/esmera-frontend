/** Faixa de garantias logo depois da Seleção: só o que a loja já promete
 * em outras páginas (Presenteáveis, ficha e carrinho). */
const ASSURANCES = [
  {
    title: "Pedra natural",
    text: "Esculpidas uma a uma a partir de blocos brutos brasileiros.",
  },
  {
    title: "Até 5x sem juros",
    text: "Parcelamento em até cinco vezes sem juros.",
  },
  {
    title: "Atendimento pelo WhatsApp",
    text:
      "A curadoria confirma disponibilidade e detalhes finais de cada pedido.",
  },
];

export default function HomeAssurances() {
  return (
    <section class="esh-assurances" aria-label="Como funciona a compra">
      <div class="esv-shell">
        <ul class="esh-assurances-list">
          {ASSURANCES.map((item, index) => (
            <li class="esh-assurance" key={item.title}>
              <span class="esh-assurance-num" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 class="esh-assurance-title">{item.title}</h3>
              <p class="esh-assurance-text">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
