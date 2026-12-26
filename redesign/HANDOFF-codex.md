# Prompt para o Codex: continuar o redesign da Esméra

Você vai continuar o redesign do site esmeradecor.com.br, que já está em andamento.

- As Fases 0 a 4 estão prontas e commitadas.
- A **Fase 5 (refino editorial)** está em andamento na branch `redesign/fase-5-refino-editorial`, com todo o trabalho **ainda não commitado** na árvore de trabalho.

Antes de mexer em qualquer arquivo, leia este documento inteiro, `redesign/fase-4-relatorio.md` e `git diff --stat`.

Atualizado em 08/12/2026.

---

## 1. Projeto e ambiente

- **Repositório:**
  - `amorimpaulohenrique04-cpu/esmera-frontend`;
  - clonado em `C:\Users\PAULO HENRIQUE\Documents\Projetos\esmera-frontend` (Windows; Git Bash e PowerShell disponíveis).
- **Stack:**
  - deco.cx sobre Fresh 1.7.3, Deno e Preact;
  - páginas em `routes/`, seções em `sections/Esmera/`, componentes interativos em `islands/`, regras em `lib/esmera/`;
  - CSS próprio em `static/css/`, com tokens em `static/css/tokens.css`.
- **Backend:** Payload CMS (projeto `esmeracms`) em https://esmera-cms-production.up.railway.app.
  - O catálogo, as categorias, o menu e os textos da home vêm de lá.
- **Servidor de dev:**
  - `deno task dev` (http://localhost:8000);
  - normalmente já está rodando no terminal do dono. Não o derrube.
- **Depois de qualquer edição de CSS**, mude `styleRevision` em `routes/_app.tsx`. A revisão atual é `"2026-12-08-fase-6l"`; use um sufixo novo a cada rodada.
  - Isso invalida o cache do CSS.
  - Faz o servidor recarregar sozinho, o que leva de 30 a 60 s. Nesse intervalo, `localhost:8000` recusa a conexão.
- **Testes:** `deno test -A tests/` roda 196 testes, todos passando hoje.
  - `tests/performance/p2_performance_contract_test.ts` define orçamentos de tamanho de CSS.
    - `static/css/shell.css` tem limite de 26000 bytes e está com uns 23500.
  - `tests/shell/storefront_shell_test.tsx` fixa vários detalhes da header:
    - alturas do logo;
    - ordem Logo → Menu → Busca → Carrinho;
    - tempo de abertura do menu;
    - cor do fundo escurecido;
    - proibição da classe `is-scrolled` (veja a seção 2).
  - Quando uma mudança aprovada contradiz um teste, atualize o teste e diga isso no relatório.
  - `tests/product/product_modal_contract_test.ts` fixa o contrato do modal.
- **Capturas de tela:** `node redesign/scripts/shoot.mjs <pasta-de-saída> [baseURL]`, em 375, 768 e 1440 px.
  - Exige o Playwright instalado fora do repositório, com `PW_DIR` apontando para a pasta que contém `node_modules/playwright`.
  - Verifique também 1240 px, onde a header muda de layout.
- **Exportação em HTML único** (o dono usa para mostrar o site fora do servidor):
  1. `deno run -A scripts/export-html/build.ts http://localhost:8000 redesign/export/esmera-site.html`
  2. `cd redesign/export && python -I ../../scripts/export-html/variants.py`. Isso gera `esmera-leve.html` e `esmera-aistudio.html`.
  - `redesign/export/` está no .gitignore.
  - Regenere os três arquivos ao fim de cada rodada de mudanças visuais.
- **Detector de design:** `npx -y impeccable detect --json --viewport 1280x800 <url>`. Os resultados anteriores estão em `redesign/detector/`.

## 2. Regras fixas (decisões do dono; não proponha alternativas sem pedido)

- **Fontes:**
  - texto em **Inter** (300/400/500);
  - títulos em **Plus Jakarta Sans** (300/400/500), via `--font-display`.
  - Não importe outras.
- **Paleta** (`tokens.css`):
  - fundo `#F4F1EA` (`--color-bg`) e pedra `#EAE5DC` (`--color-bg-alt`);
  - tinta `#1B1A17` e texto secundário `#68645D`;
  - ação `#1B1A17` (`--color-action`);
  - **verde-esmeralda `#163026` (`--color-emerald`)** só em detalhes, nos usos listados abaixo.
  - Onde o verde aparece hoje:
    - contadores da header;
    - item do menu ativo ou com o mouse;
    - traço sob o item do menu;
    - links do mega-menu ao passar o mouse;
    - link "Ver tudo".
- **Logo na header:** `static/esmera-wordmark.png`.
  - É o recorte do `esmera-logo.png` só com "esméra", **sem** a frase "Esculpida na essência", que ficava ilegível e repetia o chapéu da abertura.
  - Alturas: 34 px no desktop, 28 px abaixo de 1240 px, 26 px abaixo de 768 px.
  - O manuscrito não muda.
- A ficha da peça continua sendo um **modal**.
- O **checkout continua pelo WhatsApp.**
- **Header no desktop (≥ 1240 px), em dois andares, com 110 px no total:**
  - em cima, 64 px: logo no centro e ícones de busca, favoritos e sacola à direita, encostados na margem do conteúdo;
  - embaixo, 45 px: os links do menu centralizados, em 12 px, com `.10em` e 36 px entre eles.
  - "A Esméra" aparece no menu como **"Sobre"**, pelo mapa `ROOT_LABELS` em `islands/DynamicMenu.tsx`.
  - Abaixo de 1240 px, a header fica em uma linha, com gaveta.
- **Header ao rolar:** rolar para baixo recolhe a header; rolar para cima a traz de volta, no padrão Dior e Boca Rosa.
  - **Não existe mais a versão compacta.** Não a reintroduza.
  - Classe `is-retracted` no `<header>` e `esv-header-retracted` no `<html>`. A barra de filtros do /colecao e o índice da página de privacidade usam essa classe para subir junto.
  - **Não use a classe `is-scrolled`.** O CSS antigo em `static/css/pages/colecao.css` reage a ela, e um teste a proíbe.
- **Mega-menu editorial** (Peças e Coleções; os dados vêm do menu do CMS):
  - largura total, fundo areia, conteúdo em até 1280 px;
  - três colunas, mais uma coluna de 320 px reservada para o destaque;
  - grupos com filhos viram colunas com título pequeno;
  - itens sem filhos (as pedras de Coleções) viram uma lista corrida em três colunas;
  - "Ver tudo em {Seção} →" em verde;
  - abre em 140 ms e fecha 200 ms depois que o mouse sai.
  - O cartão de destaque só aparece se o item tiver `menuHighlights` ou imagem no CMS. Hoje nenhum tem; não invente.
- **Links de texto sem sublinhado fixo.** A seta (→) indica que é clicável.
  - Exceção: o botão "Tentar novamente" do erro de favoritos.
- **Texto da abertura (home):**
  - no desktop, centralizado na altura da foto e alinhado à esquerda, com largura máxima de 520 px;
  - no celular (≤ 599 px), embaixo da foto;
  - chapéu em 11 px com `.14em`;
  - título em até 40 px, peso 300, `line-height` 1,15 e `.04em`;
  - botão com 26 px de margem lateral e `.10em`.
- **Nomes das peças nos cards** de /colecao em caixa mista (14,5 px; 14 px no celular).
- **Rodapé:** sem "Brasil"; a coluna "Esméra" se chama "Marca".

## 3. Pare e consulte o dono antes de

- mudar fontes ou cores;
- mudar o menu, URLs ou nomes de seção, ou criar ou remover páginas;
- remover uma seção inteira;
- reescrever ou cortar textos (mostre "antes → depois");
- alterar dados do catálogo ou do menu no CMS;
- recortar fotos de forma que a peça fique cortada;
- adicionar dependências ou serviços externos;
- apagar arquivos (mostre a lista antes);
- **commitar** (o dono decide quando), commitar na `main`, dar push ou fazer deploy;
- qualquer mudança radical.

Ao consultar, traga 2 ou 3 opções, com a recomendada primeiro. Fale com o dono em português.

## 4. Regras de trabalho

- **Commits:**
  - pequenos e verificáveis, só quando o dono pedir;
  - mensagens em português, no padrão `redesign(fase-N): ...`.
- **Nunca commite `static/tailwind.css`.** O servidor de dev o regenera e ele sempre aparece modificado.
- Antes de editar um componente, ache **todos os lugares onde ele é usado** (grep).
- **Nunca invente dados**: textos, medidas, matérias, fotos, depoimentos, números, contagens.
- **Não toque** em preços, no checkout, na integração com o WhatsApp nem em analytics.
- **Mocks do dono:** quando o dono manda um HTML de referência, aplique tamanho, espaçamento, posição e comportamento, mas mantenha:
  - as fontes e o logo do site;
  - os dados reais do CMS.
  - Diga no relatório o que ficou diferente do mock e por quê.
- **Verificação ao fim de cada rodada:**
  - capturas em 375, 768, 1240 e 1440 px;
  - console sem erros;
  - navegação pelo teclado (foco visível, Esc, ordem do Tab);
  - contraste AA (texto ≥ 4,5:1);
  - testes passando;
  - exports regenerados.
- **CSS antigo:** o `colecao.css` tem uma primeira linha minificada com regras antigas da header e do mega-menu (`.esv-mega-v2-heading>a`, `.esv-nav-v2-level-heading>a`, `body:has(.esv-header.is-scrolled)`…).
  - Quando um estilo novo "não pega", confira se uma regra dali está ganhando.
  - Neutralize com uma declaração explícita no `shell.css`.

## 5. O que já foi feito

As branches estão em cadeia, e nada foi enviado ao GitHub:

`fase-0-base` → `fase-1-ajustes` → `fase-2-colecoes` → `fase-3-modal` → `fase-4-prototipo` → `fase-5-refino-editorial`

| Fase | Branch | Relatório | Resumo |
|---|---|---|---|
| 0 Base | `redesign/fase-0-base` | `fase-0-relatorio.md` | CSS reorganizado em `static/css/`, tokens únicos, `PRODUCT.md` e `DESIGN.md`. |
| 1 Ajustes | `redesign/fase-1-ajustes` | `fase-1-relatorio.md` | Contraste AA, cortes de texto aprovados no CMS, bloco Presenteáveis na home. |
| 2 Coleções | `redesign/fase-2-colecoes` | `fase-2-relatorio.md` | Card novo, barra fixa de filtros, gaveta de filtros. |
| 3 Modal | `redesign/fase-3-modal` | `fase-3-relatorio.md` | Modal com foto grande, seções, quantidade e nota. |
| 4 Protótipo | `redesign/fase-4-prototipo` | `fase-4-relatorio.md` | Paleta, fontes, header, rodapé, home, coleção, modal e A Esméra no estilo do protótipo "ALVA". |
| 5 Refino | `redesign/fase-5-refino-editorial` | **ainda não escrito** | Tudo abaixo, **sem commit**. |

**Fase 5: o que está na árvore de trabalho (sem commit)**

- **Header:** dois andares a partir de 1240 px, ícones no lugar dos textos, contadores em verde, logo sem a frase, recolher e mostrar ao rolar.
  - Arquivos: `islands/EsmeraHeader.tsx`, `static/css/shell.css` e `static/esmera-wordmark.png`, que é novo.
- **Mega-menu editorial e "Sobre":** `islands/DynamicMenu.tsx` e `static/css/shell.css`.
- **Home:**
  - texto da abertura reposicionado;
  - prateleira com abas (Destaques e Recém-chegadas), com título visível;
  - novos `components/esmera/HomeAmbients.tsx`, `HomeOrigin.tsx` e `islands/HomeShelfTabs.tsx`;
  - dados em `lib/esmera/homeAmbients.ts` e `homeStones.ts`;
  - CSS em `static/css/pages/home.css`.
- **Modal da peça:**
  - `islands/ProductModal.tsx` e `components/esmera/ProductStage.tsx` / `ProductRelated.tsx`, que são novos;
  - `components/esmera/ProductMediaViewer.tsx` foi removido.
- **Sem sublinhados fixos:** `base.css`, `footer.css`, `islands/FooterLeadForm.tsx` e `islands/FavoritesPage.tsx`, que ganharam a seta.
- **Rodapé:** "Marca" e sem "Brasil" (`sections/Esmera/Footer.tsx`).
- **Cards em caixa mista:** `static/css/components/product-card.css`.
- **Exportação em HTML único:** `scripts/export-html/`, que é novo e está sem commit.
- **Testes atualizados:**
  - `tests/shell/storefront_shell_test.tsx`;
  - `tests/product/product_modal_contract_test.ts`;
  - `product_modal_cache_contract_test.ts`.

## 6. Pendências

- **Escrever `redesign/fase-5-relatorio.md`**, no formato dos anteriores (o que mudou, verificação, o que o dono precisa decidir), a partir de `git diff` e da seção 5.
- **Commit da Fase 5:** só quando o dono pedir.
  - Separe em commits por assunto: header, mega-menu, home, modal, links, rodapé e exportação.
  - Deixe de fora `static/tailwind.css`.
- **Dados que o dono precisa preencher no CMS** (não invente):
  - imagem ou destaque (`menuHighlights`) dos itens Peças e Coleções, para o cartão do mega-menu;
  - texto de descrição das coleções;
  - matéria em 8 peças;
  - medidas (só 1 de 139 tem).
- **Decisão em aberto:** o chapéu da abertura (11 px) está abaixo do mínimo de 12 px adotado antes. Voltar a 12 px é uma linha em `home.css`.
- **Arquivos sem uso**, aguardando aprovação para apagar: `islands/GiftCollectionPopup.tsx` e `static/css/components/gift-popup.css`.
- **Fase final:**
  1. rodar testes, detector, capturas, teclado e contraste em todas as páginas;
  2. fazer o deploy único conforme `redesign/checklist-deploy.md`: juntar as branches na ordem, abrir o PR para `main` sem `tailwind.css` e conferir se o Railway publicou o commit.
  - **Push, PR e deploy só com o "sim" do dono.**

## 7. Primeira mensagem esperada de você

1. Confirme que leu este documento e `redesign/fase-4-relatorio.md`.
2. Rode `git status` e `deno test -A tests/` para confirmar o estado (196 testes passando, Fase 5 sem commit).
3. Pergunte ao dono o que ele quer a seguir, oferecendo:
   - (a) escrever o relatório da Fase 5;
   - (b) separar a Fase 5 em commits;
   - (c) continuar ajustes visuais.
