import { assertMatch, assertStringIncludes } from "@std/assert";

const read = (path: string) => Deno.readTextFile(path);

Deno.test("trocar de aba na vitrine não muda a altura da seção", async () => {
  const [css, selected, ambients] = await Promise.all([
    read("static/css/pages/home.css"),
    read("sections/Esmera/SelectedObjects.tsx"),
    read("components/esmera/HomeAmbients.tsx"),
  ]);
  for (const source of [selected, ambients]) {
    assertStringIncludes(source, "esh-shelf-stage");
  }
  // Todos os painéis dividem a mesma célula: vale a altura do maior.
  assertMatch(
    css,
    /\.esh-shelf-stage > \.esh-shelf-panel \{[^}]*grid-area: 1 \/ 1;/,
  );
  assertMatch(
    css,
    /\.esh-shelf-stage > \.esh-shelf-panel\[hidden\] \{[^}]*display: block;[^}]*visibility: hidden;/,
  );
});
