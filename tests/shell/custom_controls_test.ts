import { assertEquals, assertStringIncludes } from "@std/assert";
import {
  listPlacement,
  matchByText,
  stepOption,
} from "../../lib/esmera/customSelect.ts";

const options = [
  { label: "Selecione uma frase", disabled: false },
  { label: "Família é tudo", disabled: false },
  { label: "Amor", disabled: true },
  { label: "Água e luz", disabled: false },
];

Deno.test("as setas pulam opções indisponíveis e param nas pontas", () => {
  assertEquals(stepOption(options, 1, 1), 3);
  assertEquals(stepOption(options, 3, 1), 3);
  assertEquals(stepOption(options, 3, -1), 1);
  assertEquals(stepOption(options, 0, -1), 0);
});

Deno.test("digitar encontra a opção sem depender de acento", () => {
  assertEquals(matchByText(options, "agu", 0), 3);
  assertEquals(matchByText(options, "familia", 3), 1);
  assertEquals(matchByText(options, "amor", 0), -1);
});

Deno.test("a lista cabe na tela e abre para cima quando falta espaço", () => {
  const view = { width: 375, height: 800 };
  const below = listPlacement(
    { left: 300, top: 100, bottom: 140, width: 60 },
    { width: 220, height: 240 },
    view,
  );
  assertEquals(below, { left: 143, top: 146, maxHeight: 320 });
  const above = listPlacement(
    { left: 20, top: 700, bottom: 744, width: 335 },
    { width: 335, height: 240 },
    view,
  );
  assertEquals(above, { left: 20, top: 454, maxHeight: 320 });
});

Deno.test("todas as páginas recebem seletor e barra de rolagem próprios", async () => {
  const [header, app, css, manifest] = await Promise.all([
    "sections/Esmera/Header.tsx",
    "routes/_app.tsx",
    "static/css/components/esm-controls.css",
    "fresh.gen.ts",
  ].map((path) => Deno.readTextFile(path)));
  assertStringIncludes(header, "<EsmeraSelects />");
  assertStringIncludes(manifest, "./islands/EsmeraSelects.tsx");
  assertStringIncludes(app, 'css("components/esm-controls.css")');
  assertStringIncludes(css, "*::-webkit-scrollbar-thumb");
  assertStringIncludes(css, "prefers-reduced-motion");
  // No Chrome, `scrollbar-width: thin` desliga a barra própria.
  for (
    const sheet of ["esm-drawers", "esm-favorites", "frame-personalization"]
  ) {
    const text = await Deno.readTextFile(
      `static/css/components/${sheet}.css`,
    );
    assertEquals(text.includes("scrollbar-width: thin"), false, sheet);
  }
});
