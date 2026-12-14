# Auditoria de design: plano para fechar os achados restantes

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolver todos os achados da auditoria de design (método wonjyou/design-audit, 13/12) que ainda estão abertos, no código e no CMS.

**Architecture:** Mudanças pequenas e locais em componentes Preact/Fresh e CSS já existentes; nenhuma rota, API ou modelo de dados novo. O que depende de conteúdo fica numa lista para o CMS (Tarefa 9) e não é inventado no código.

**Tech Stack:** Deno Fresh 1.7.3, Preact (islands), Payload CMS, CSS por página em `static/css/`, testes `deno test` com `@std/assert` e `preact-render-to-string`.

**Spec:** a auditoria entregue no chat em 13/12 (achados 1–15 da tabela de prioridades), resumida abaixo em "Situação".

## Situação (13/12)

| # | Achado | Estado |
|---|---|---|
| 1 | WhatsApp cobre o "+" da grade | ✅ feito |
| 2 | Ficha sem medidas | Tarefa 3 + CMS (Tarefa 9) |
| 3 | Cards sem link | ✅ coleção · home na Tarefa 1 |
| 4 | Dois produtos com o mesmo nome | Tarefa 2 (o CMS já tem o subtítulo "Com tampa") |
| 5 | "Esmeralda" na ficha de Bege Bahia | ✅ feito |
| 6 | Descrição duplicada na ficha | ✅ feito |
| 7 | Coleção / Coleções / Peças / Todas as peças | Tarefa 4 + CMS |
| 8 | Fuschita × Fushita | CMS (Tarefa 9) |
| 9 | Cinco rótulos para adicionar ao carrinho | ✅ feito |
| 10 | Sem sinais de confiança na home | Tarefa 5 |
| 11 | Pouca peça na 1ª tela do celular | Tarefa 6 |
| 12 | Dois formatos de card | Tarefa 7 (depende da decisão D3) |
| 13 | Dois `<main>` | ✅ feito |
| 14 | Foto pequena na ficha · números 02–10 claros | Tarefa 8 · números: sem mudança (já são `aria-hidden` e `--color-ink-3` é o tom reservado a numeração decorativa) |
| 15 | Lista privada sem promessa · e-mail @hotmail | Tarefa 9 (texto e e-mail vêm de você) |

## Decisões que precisam do seu OK antes de executar

- **D1 — Nome da página `/colecao`:** título da aba e breadcrumb passam a "Todas as peças"; o H1 passa de "Objetos de presença singular." (que repete a home) para "Todas as peças."; o sobretítulo "Curadoria em pedra natural" fica. *Recomendado.* Alternativa: manter o H1 e trocar só título e breadcrumb.
- **D2 — Textos da faixa de garantias na home** (todos já publicados no site, nada novo):
  - 01 **Pedra natural** — "Esculpidas uma a uma a partir de blocos brutos brasileiros."
  - 02 **Até 5x sem juros** — "Parcelamento em até cinco vezes sem juros."
  - 03 **Atendimento pelo WhatsApp** — "A curadoria confirma disponibilidade e detalhes finais de cada pedido."
- **D3 — Card da home:** alinhar só a ordem das informações à da coleção (nome e preço na mesma linha, matéria embaixo), mantendo a foto 3:2 da home. *Recomendado.* Alternativa: deixar como está e fechar o achado 12 como intencional.

## Global Constraints

- Nunca commitar `static/tailwind.css`; nada de push, deploy ou commit em `main`.
- Commits só depois que você aprovar a execução deste plano; mensagem em português no formato `redesign(fase-5): ...`.
- Nunca inventar dado: medidas, nomes, grafias e e-mail vêm do CMS ou de você.
- Não mexer em preços, checkout, mensagem do WhatsApp nem analytics. O subtítulo da Tarefa 2 aparece na tela do carrinho, **não** no texto enviado ao WhatsApp.
- Depois de mexer em CSS, subir `styleRevision` em `routes/_app.tsx` (formato `"2026-12-DD-auditoria-N"`).
- Conferir em 375, 820 e 1440, sem rolagem horizontal.
- Testes que chamam `/api/esmera-lead` interceptam a rota (nenhum lead real no CMS).
- `static/pdp/editorial-template.html` fica em cache no servidor: depois de editar, `touch lib/esmera/editorialPdp.ts` para o dev server recarregar.

## Review Focus

- **Peça com subtítulo mas nome único:** não deve ganhar complemento (só nomes repetidos na mesma lista ganham). Teste na Tarefa 2.
- **Carrinho antigo no `localStorage` sem `subtitle`:** tem que abrir sem erro e sem complemento. Teste na Tarefa 2.
- **Medida com só largura e altura, ou com valor quebrado (125 mm):** "12,5 × 30 cm", nunca "12.5" nem "undefined". Teste na Tarefa 3.
- **Ctrl/Cmd/botão do meio no card da home:** abre a peça em nova aba sem disparar o modal; clique comum continua indo à peça. Verificação manual na Tarefa 1.
- **Coleção filtrada no celular:** esconder a introdução não pode esconder o texto das páginas de pedra que dependem dele para dizer qual pedra está filtrada (o H1 da pedra continua). Verificação na Tarefa 6.

---

### Tarefa 0: Ponto de partida

Todo o trabalho desde a fase 4 está sem commit e mistura arquivos que as próximas tarefas vão tocar de novo; sem um ponto de partida, cada commit de tarefa arrastaria mudanças antigas.

- [ ] **Passo 1:** `deno task check` (ou `deno check main.ts dev.ts`), `deno lint`, `deno test -A` → 214 passed, 0 failed.
- [ ] **Passo 2:** `git status` e conferir que `static/tailwind.css` não está na lista do `git add`.
- [ ] **Passo 3:** commit único `redesign(fase-5): refino editorial, rodapé, carrinho, zoom e primeiros ajustes da auditoria` com todos os arquivos modificados e novos, menos `static/tailwind.css` e `.playwright-mcp/`.

### Tarefa 1: Cards da home viram links

**Files:**
- Modify: `components/esmera/ObjectCard.tsx` (o `<ProductActions presentation="media">`)
- Test: `tests/esmera/product_card_links_test.tsx` (novo)

**Interfaces:**
- Consumes: `ProductActions` já aceita `href?: string`; com ele renderiza `<a>` e intercepta só o clique comum (feito em 13/12).
- Produces: nada novo.

- [ ] **Passo 1: Teste que falha** — `Deno.test("home card links to its product page")`: `renderToString(<ObjectCard item={fixture} />)` contém `href="/produto/ponta-de-esmeralda"` e não contém `<button class="esv-product-modal-trigger`. Use a fixture `StorefrontProductV2` de `tests/esmera/product_card_test.ts` (slug `ponta-de-esmeralda`).
- [ ] **Passo 2:** `deno test -A tests/esmera/product_card_links_test.tsx` → FAIL (não acha o `href`).
- [ ] **Passo 3:** em `ObjectCard`, passar `href={`/produto/${encodeURIComponent(vm.slug)}`}` ao `ProductActions`. Em `static/css/components/product-card.css`, garantir `text-decoration: none` e o mesmo `:focus-visible` para `a.esv-product-modal-trigger-media`.
- [ ] **Passo 4:** teste → PASS; `curl -s localhost:8000/ | grep -c 'href="/produto/'` > 0; no navegador, clique comum abre a peça e Ctrl+clique abre nova aba.
- [ ] **Passo 5:** commit `redesign(fase-5): cards da home como links`.

### Tarefa 2: Peças de mesmo nome ganham o complemento

**Files:**
- Create: `lib/esmera/cartStorage.ts` — recebe o tipo `StoredCartItem` e o `emptyProduct` que hoje estão em `islands/EsmeraHeader.tsx` (~linhas 33 e 74). Fica fora do island porque o Fresh trata exportações de arquivos em `islands/` como islands.
- Modify: `components/esmera/CollectionProductCard.tsx` (prop `detail`), `islands/CollectionEditorial.tsx` (grade), `islands/EditorialProduct.tsx` (grade "Você também vai gostar"), `islands/EsmeraHeader.tsx` (importa de `cartStorage.ts`; gravação em ~478 e linha do carrinho em ~1033), `static/css/components/collection-product-card.css`
- Test: `tests/esmera/same_name_detail_test.tsx` (novo)

**Interfaces:**
- Consumes: `repeatedTitleDetails(items): Map<string, string>` de `components/esmera/ObjectCard.tsx` (id → subtítulo, só para nomes repetidos).
- Produces: `CollectionProductCard` aceita `detail?: string`, renderizado dentro do título como `<span class="collection-card-title-detail"><span class="esv-sr-only">,</span> {detail}</span>`, igual ao `ObjectCard`. Em `lib/esmera/cartStorage.ts`: `export type StoredCartItem` (com o novo `subtitle?: string`) e `export function storedToProduct(item: StoredCartItem): EsmeraObject` (o antigo `emptyProduct`).

- [ ] **Passo 1: Testes que falham:**
  - `card shows the detail when given`: `renderToString(<CollectionProductCard product={p} detail="Com tampa" onQuick={() => {}} />)` contém `Com tampa`.
  - `unique name gets no detail`: `repeatedTitleDetails([a, b])` com títulos diferentes e subtítulos preenchidos → `size === 0`.
  - `stored cart item without subtitle still loads`: `storedToProduct(item)` com um item sem `subtitle` → `subtitle === undefined`, sem lançar erro; com `subtitle: "Com tampa"` → `"Com tampa"`.
- [ ] **Passo 2:** rodar o arquivo → FAIL.
- [ ] **Passo 3:** implementar:
  - `CollectionEditorial`: `const details = useMemo(() => repeatedTitleDetails(items), [items])` e passar `detail={details.get(product.id)}`.
  - `EditorialProduct`: o mesmo sobre a lista `related` já filtrada.
  - Carrinho: gravar `subtitle: product.subtitle`; na linha, mostrar o subtítulo só quando outra linha do carrinho tem o mesmo título (usar `repeatedTitleDetails(cart.map((i) => i.product))`). Não tocar no montador da mensagem do WhatsApp.
- [ ] **Passo 4:** testes → PASS; no navegador, a ficha do Trio de Vasos em Bege Bahia mostra "Organizador de Lavabo em Bege Bahia · Com tampa" e o outro sem complemento ou com o seu; com os dois no carrinho, cada linha mostra o seu.
- [ ] **Passo 5:** commit `redesign(fase-5): complemento para peças de mesmo nome`.

### Tarefa 3: Medidas na ficha

**Files:**
- Modify: `lib/esmera/quickBuy.ts` (`productDimensions`), `lib/esmera/editorialPdp.ts` (~linhas 184–191: trocar a cópia local pela função)
- Test: `tests/product/editorial_pdp_test.ts`

**Interfaces:**
- Produces: `productDimensions(product: EsmeraObject): string` — inclui a profundidade quando há `depthMm`, com vírgula decimal: `"12,5 × 30 × 8 cm"`.

- [ ] **Passo 1: Testes que falham** (no `Deno.test` existente das medidas):
  - `{ widthMm: 125, heightMm: 300, depthMm: 80 }` → `"12,5 × 30 × 8 cm"`.
  - `{ widthMm: 125, heightMm: 300 }` → `"12,5 × 30 cm"`.
  - O caso atual `{ widthMm: 200, heightMm: 200 }` → `"20 × 20 cm"` continua.
  - `renderEditorialPdp` com `physicalSpecs` preenchido contém `<span class="spec-label">Dimensões</span>` e o valor; sem medidas, a linha "Dimensões" não aparece.
- [ ] **Passo 2:** rodar → FAIL nos dois primeiros.
- [ ] **Passo 3:** cm com `(mm / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 })`; `editorialPdp.ts` passa a chamar `productDimensions(product)`.
- [ ] **Passo 4:** testes → PASS.
- [ ] **Passo 5:** commit `redesign(fase-5): medidas com profundidade na ficha`.

As medidas só aparecem quando o CMS tiver `physicalSpecs` ou um atributo "Medidas"/"Dimensões" (Tarefa 9). Hoje os dois produtos consultados têm tudo `null`.

### Tarefa 4: Um nome por coisa (depende de D1)

**Files:**
- Modify: `islands/CollectionEditorial.tsx` (breadcrumb "Coleção", linhas ~283 e ~293), `routes/colecao/index.tsx:49` (título de reserva), `lib/esmera/collectionEditorial.ts` (`DEFAULT_HERO`)
- Test: `tests/esmera/collection_editorial_test.ts`

- [ ] **Passo 1: Teste que falha:** `DEFAULT_HERO.title === "Todas as peças."` e `DEFAULT_HERO.eyebrow === "Curadoria em pedra natural"` (com D1 recomendado).
- [ ] **Passo 2:** rodar → FAIL.
- [ ] **Passo 3:** breadcrumb "Coleção" → "Todas as peças" (nas duas ocorrências); reserva do título `"Todas as peças"`; `DEFAULT_HERO.title` conforme D1. Os títulos por pedra (`STONE_COPY`) não mudam.
- [ ] **Passo 4:** teste → PASS; `/colecao` mostra "Início / Todas as peças"; filtrando uma pedra, o H1 é o da pedra.
- [ ] **Passo 5:** commit `redesign(fase-5): Todas as peças como nome de /colecao`.

O título da aba hoje vem do SEO do catálogo no CMS ("Coleções"): trocar lá (Tarefa 9).

### Tarefa 5: Faixa de garantias na home (depende de D2)

**Files:**
- Create: `components/esmera/HomeAssurances.tsx`
- Modify: `sections/Esmera/PayloadHome.tsx` (logo depois da seção Seleção, antes da lista de pedras), `static/css/pages/home.css`
- Test: `tests/editorial/home_block_hygiene_test.ts`

**Interfaces:**
- Produces: `export default function HomeAssurances(): JSX.Element` — `<section class="esh-assurances" aria-label="Como funciona a compra">` com três itens: número `aria-hidden`, `<h3>` e `<p>` com os textos de D2.

- [ ] **Passo 1: Teste que falha:** `renderToString(<HomeAssurances />)` contém "Pedra natural", "Até 5x sem juros", "Atendimento pelo WhatsApp"; o CSS da home contém `.esh-assurances`.
- [ ] **Passo 2:** rodar → FAIL.
- [ ] **Passo 3:** componente e CSS. Usar as mesmas medidas da faixa `.gift-pillars` de `static/css/pages/presenteaveis-edicao.css` (~linhas 832–860): 3 colunas no desktop, 1 no celular, fio fino em cima, números em `--color-ink-3`. Inserir em `PayloadHome`.
- [ ] **Passo 4:** teste → PASS; home em 375/820/1440 sem rolagem horizontal; a faixa não empurra a seção seguinte para debaixo do cabeçalho.
- [ ] **Passo 5:** commit `redesign(fase-5): faixa de garantias na home`.

### Tarefa 6: Mais peça na primeira tela da coleção no celular

**Files:**
- Modify: `static/css/pages/colecao-editorial.css` (bloco `@media (max-width: 767px)`, perto de `.hero-desc` ~linha 775)
- Test: `tests/esmera/collection_editorial_test.ts` (contrato de CSS)

- [ ] **Passo 1: Teste que falha:** o CSS contém, dentro de `@media (max-width: 767px)`, `.hero-desc` com `display: none`.
- [ ] **Passo 2:** rodar → FAIL.
- [ ] **Passo 3:** esconder `.hero-desc` até 767px; o sobretítulo e o H1 ficam.
- [ ] **Passo 4:** teste → PASS; em 375×812 o topo do primeiro card fica em ≤ 480 px (hoje 603); em 820 o texto continua.
- [ ] **Passo 5:** commit `redesign(fase-5): coleção mostra as peças antes no celular`.

### Tarefa 7: Card da home na ordem da coleção (depende de D3)

**Files:**
- Modify: `components/esmera/ObjectCard.tsx` (bloco `.esv-product-card-copy`), `static/css/components/product-card.css`
- Test: `tests/esmera/product_card_css_test.ts`

- [ ] **Passo 1: Teste que falha:** no HTML do `ObjectCard`, `esv-card-title` vem antes de `esv-card-material`; o CSS de `.esv-product-card-copy` usa `grid-template-columns: minmax(0, 1fr) auto`.
- [ ] **Passo 2:** rodar → FAIL.
- [ ] **Passo 3:** ordem título → preço → matéria; título e preço na mesma linha; matéria em `grid-column: 1 / -1`, como em `.collection-card-info`.
- [ ] **Passo 4:** teste → PASS; home em 1440: os três cards da Seleção e os quatro de "Para cada ambiente" alinhados no mesmo baseline; em 375, título longo quebra sem empurrar o preço para fora.
- [ ] **Passo 5:** commit `redesign(fase-5): card da home na mesma ordem da coleção`.

### Tarefa 8: Foto maior na ficha (desktop)

**Files:**
- Modify: `static/pdp/editorial-template.html` (`.pdp-grid`, ~linha 466)
- Test: `tests/product/editorial_pdp_test.ts`

Medido em 13/12 a 1440: coluna da galeria 748 px, foto 644×483, painel de compra 541 px.

- [ ] **Passo 1: Teste que falha:** o CSS do template contém `grid-template-columns: minmax(0, 64fr) minmax(360px, 36fr)`.
- [ ] **Passo 2:** rodar → FAIL.
- [ ] **Passo 3:** trocar `58fr/42fr` por `64fr/36fr` só na regra de desktop (as de 1140 e 960 px ficam). `touch lib/esmera/editorialPdp.ts`.
- [ ] **Passo 4:** teste → PASS; a 1440 a foto fica com ≥ 720 px de largura e o painel com ≥ 440 px; o botão "Adicionar ao carrinho" não quebra em duas linhas.
- [ ] **Passo 5:** commit `redesign(fase-5): foto maior na ficha da peça`.

### Tarefa 9: Conteúdo e CMS (com você)

Sem código, salvo o último item.

- [ ] Preencher medidas (`physicalSpecs` em mm, ou atributo "Medidas") nas peças. Começar pelas mais vendidas.
- [ ] Padronizar a grafia da pedra: "Fuschita" (filtro e lista da home) × "Fushita" (nomes de peças). Escolher uma e corrigir coleção e peças.
- [ ] Conferir se todo par de peças com o mesmo nome tem subtítulo (o "Organizador de Lavabo" com tampa já tem; conferir o outro).
- [ ] SEO do catálogo: título "Todas as peças" (se D1).
- [ ] E-mail de contato com domínio próprio, se existir, nas configurações do site.
- [ ] Texto de apoio da "Lista privada" dizendo o que é enviado. Com o texto em mãos: `islands/FooterLeadForm.tsx`, um `<p class="esv-ft-news-help">` logo abaixo do rótulo (~linha 75), estilo em `static/css/footer.css` com 13 px em `--ft-muted`; teste em `tests/editorial/footer_premium_contract_test.ts` que o texto aparece.

### Tarefa 10: Verificação final

- [ ] `deno fmt` nos arquivos tocados, `deno lint`, `deno check main.ts dev.ts`, `deno test -A` → tudo verde.
- [ ] Subir `styleRevision`.
- [ ] Navegador em 375, 820 e 1440: home, `/colecao`, uma pedra filtrada, ficha da peça, carrinho e Presenteáveis. Sem rolagem horizontal; console sem erros.
- [ ] Rodar de novo a auditoria (mesmo método) e atualizar a tabela "Situação" deste arquivo.
