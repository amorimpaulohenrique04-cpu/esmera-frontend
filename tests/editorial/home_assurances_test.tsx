import { assertEquals, assertStringIncludes } from "@std/assert";
import { renderToString } from "preact-render-to-string";
import HomeAssurances from "../../components/esmera/HomeAssurances.tsx";

Deno.test("home assurances list what the shop already promises", () => {
  const html = renderToString(<HomeAssurances />);
  assertStringIncludes(html, 'aria-label="Como funciona a compra"');
  for (
    const text of [
      "Pedra natural",
      "Esculpidas uma a uma a partir de blocos brutos brasileiros.",
      "Até 5x sem juros",
      "Parcelamento em até cinco vezes sem juros.",
      "Atendimento pelo WhatsApp",
      "A curadoria confirma disponibilidade e detalhes finais de cada pedido.",
    ]
  ) assertStringIncludes(html, text);
});

Deno.test("os três avisos entram com o mesmo movimento da home, sem numeração", () => {
  const html = renderToString(<HomeAssurances />);
  assertEquals(html.match(/data-motion="reveal"/g)?.length, 3);
  assertEquals(html.includes("esh-assurance-num"), false);
});

Deno.test("home places the assurances after Seleção and styles them", async () => {
  const home = await Deno.readTextFile("sections/Esmera/PayloadHome.tsx");
  const css = await Deno.readTextFile("static/css/pages/home.css");
  const selected = home.indexOf("<SelectedObjects");
  const assurances = home.indexOf("<HomeAssurances");
  const directory = home.indexOf('id="territory"');
  if (!(selected < assurances && assurances < directory)) {
    throw new Error("HomeAssurances fica entre a Seleção e a lista de pedras");
  }
  assertStringIncludes(css, ".esh-assurances");
});
