# Fase 4 — Relatório (protótipo aplicado ao site)

Branch `redesign/fase-4-prototipo`, sobre `redesign/fase-3-modal`. Commits `3e4fae2`, `a31da92`, `96db7c2` e `25d0735`. Não enviado ao GitHub.

O pedido foi aplicar à Esméra o design, o layout, as cores e as fontes do protótipo "ALVA" (`D:\PROVADOR\MALVINA\amarca\ai_studio_code (1).html`). As seções que o protótipo não tem foram desenhadas no mesmo estilo, com o conteúdo da Esméra.

## Decisões da dona (antes de começar)

- **Logo:** o manuscrito continua no topo. No rodapé, "ESMÉRA" aparece em texto gigante, como a assinatura do protótipo.
- **Verde:** sai. Botões e blocos passam para a tinta `#1B1A17`. O logo manuscrito continua verde porque é o arquivo da marca (`/esmera-logo.png`).
- **Escopo:** o site inteiro: tokens, cabeçalho, rodapé, home, coleção, modal e A Esméra.

Essas escolhas substituem duas regras antigas do HANDOFF: "só Inter" e "verde como única cor de ação".

## O que mudou

1. **Paleta e fontes** (`tokens.css`, `base.css`).
   - Cores:
     - fundo `#F4F1EA`, superfície `#FAF8F4`, pedra `#EAE5DC`, mídia `#E5E0D5`;
     - tinta `#1B1A17`, texto secundário `#68645D`, linhas `#DCD6CA`.
   - Títulos em Plus Jakarta Sans (300/400/500, pelo mesmo CDN da Inter); o texto continua em Inter.
   - Os aliases antigos (`--bg`, `--muted`, `--accent`…) apontam para os tokens novos, então páginas não revisadas herdam a paleta.
2. **Cabeçalho.**
   - Três colunas: menu à esquerda, logo no centro, ações em texto à direita ("BUSCAR · FAVORITOS · CARRINHO (0)").
   - Transparente sobre a abertura. O link "Home" sai do desktop.
   - O menu hambúrguer entra abaixo de 1180 px (antes 1024 px), porque o menu em texto precisa de mais largura.
3. **Rodapé.**
   - Fundo pedra.
   - Três colunas de links (Peças, Esméra, Atendimento) e a newsletter.
   - Embaixo, a linha da marca e "ESMÉRA" gigante em `#5C5245`.
4. **Home**, na ordem:
   1. abertura com foto inteira e título em caixa alta embaixo à direita;
   2. Seleção em trio (1fr 1fr 2fr);
   3. manifesto em bloco dividido;
   4. **Recém-chegadas** (faixa de 4 peças, as mais novas do CMS, sem repetir a Seleção);
   5. **índice de categorias**, que troca a foto ao passar o mouse ou focar;
   6. peça em destaque com ficha (Matéria, Dimensões, Edição, Disponibilidade);
   7. faixa de matéria;
   8. Presenteáveis;
   9. processo em três etapas;
   10. convite privado.
5. **Card de produto.**
   - Nome em caixa alta e preço na mesma linha, com a matéria embaixo.
   - A foto continua em 3:2, para não cortar as capas.
6. **Coleção.** Fundo canvas, cabeçalho em duas colunas, barra fixa clara e subcategorias sem caixa alta.
7. **Modal da peça.**
   - Véu em tinta com desfoque e painel em superfície, sem sombra.
   - Título mais leve.
   - O botão fica em tinta.
8. **A Esméra.**
   - O processo ganhou a barra de seção do protótipo: título à esquerda, apoio à direita.
   - O manifesto tinha a coluna presa em 25ch (cerca de 200 px) e quebrava palavra a palavra. Agora vai até 560 px.

## Textos novos (para a dona revisar)

- Abertura: "Esculpida na essência" (sobretítulo) e "Objetos, vasos, bandejas e esculturas em pedra natural brasileira." (linha de apoio).
- "Recém-chegadas · Novas peças" e "Ver todas as peças".
- "Índice da coleção" / "Explore a coleção por categoria." e "Ver peças →".
- Rodapé: "Joias para o lar · Peças autorais em pedra natural". Essa linha junta os dois textos que existiam ali antes: a descrição "Peças autorais em pedras naturais…" e o lema "Joias para o lar.".

Nenhum dado de peça foi inventado. As medidas e a edição da peça em destaque vêm do CMS e somem quando não existem.

## Verificação

- **Telas:** home, coleção, modal e A Esméra em 1440, 768 e 375 px. As capturas estão em `redesign/screenshots/fase-4/`, que fica fora do git.
  - Sem rolagem lateral em 375 e 768.
  - O menu do celular abre e fecha (Esc).
  - O modal no celular mantém a barra fixa com quantidade e botão.
- **Testes:** 195 passando. Seis contratos fixavam o markup antigo e foram atualizados com a mesma intenção:
  - **Rodapé:** novo padding (64/48) e a assinatura.
  - **Motion:**
    - O reveal do índice fica no `<li>`. O Preact reescreve a classe do link no hover e apagaria as classes do motion.
    - Continua sem `media-reveal` no índice.
  - **Card:** home.css foi reescrito e não tem mais segmentos; as checagens de "sem !important" agora valem para o arquivo inteiro.
  - **Território → índice:** cada linha é um link e o foco também troca a foto.
  - **Cabeçalho:**
    - altura 64 px;
    - nova curva de easing;
    - cor do navegador `#1B1A17` sobre a abertura e `#F4F1EA` no resto.
  - **Abertura:** agora é um bloco com camadas absolutas, então o `display: block` do `#main-content` não a desmonta. O carrossel mantém o `display: grid`.
- **Orçamentos de CSS:** nenhum foi alterado, e todos os arquivos cabem neles:

  | Arquivo | Tamanho | Orçamento |
  | --- | --- | --- |
  | shell | 25,9 KB | 26 KB |
  | card | 19,7 KB | 22 KB |
  | modal | 27,4 KB | 28 KB |
  | coleção | 33,1 KB | 36 KB |
  | home | 15,6 KB | 38 KB |
  | base | 64 KB | 72 KB |

- **Tipos e lint:** `deno check` e `deno lint` sem erros. `deno fmt` foi rodado nos arquivos novos.
- **Contraste (AA):**
  - texto secundário 5,2:1 no fundo, 5,6:1 na superfície e 4,7:1 na pedra;
  - assinatura do rodapé 6,1:1;
  - texto claro sobre tinta 16,4:1.
  - O tom `#989287` (2,7:1) aparece só nos números do índice, que são decorativos e ocultos dos leitores de tela.
- **Console:** sem erros na home, na coleção, no modal e em A Esméra.
  - Ficam dois avisos de "preload não usado": o CSS do modal (carregado antes de abrir a peça) e, no celular, a foto 1200 da abertura.
  - Os dois já existiam antes desta fase: as propriedades da foto da abertura são as mesmas da fase 3.

## Observações

- **Fotos de A Esméra não carregam no navegador.**
  - O endereço vem do Google Drive (`drive.google.com/thumbnail`). O `curl` recebe o JPEG, mas o Chromium (Playwright e o navegador do app) recebe erro, e o endereço direto `lh3.googleusercontent.com` falha igual.
  - Isso vem de antes desta fase (commit `06b72f8`).
  - O caminho seguro é subir essas seis fotos para o CMS ou para `static/`. Precisa da aprovação da dona, porque envolve baixar os arquivos da pasta dela.
- **Índice com 3 categorias:** só três categorias do menu têm foto no CMS. Com foto nas outras, elas entram sozinhas (máximo de 6).
- **Logo verde:** é o PNG da marca e não foi recolorido. Se a dona quiser tudo em tinta, é preciso uma versão do arquivo em `#1B1A17`.
- **Página da peça** (`/produto/[slug]`): continua com o `SignatureObject` antigo. O destaque novo (`HomeSignature`) é só da home.
- **DESIGN.md e PRODUCT.md** ainda descrevem a paleta verde e a regra "só Inter". Atualizar quando a dona aprovar o visual.
