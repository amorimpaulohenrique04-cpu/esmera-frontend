# Fase 1 — Relatório

Branch `redesign/fase-1-ajustes`, sobre `redesign/fase-0-base`. Dois commits (`59e6f62`, `4a94259`). Não enviado ao GitHub.

## O que mudou

1. **Sem numeração na home.** "03 — Seleção", "05 — Peça em destaque", "06 — Matéria", "07 — Nosso processo" e "08 — Atendimento exclusivo" perdem o número. O rótulo fica.
2. **Cards de categoria com o nome da categoria.** O título de cada card vem do CMS e é exibido como "Mesa & Servir", "Bandejas" e "Vasos & Centros", com "&" igual ao menu. O kicker saiu. O texto de cada card não mudou.
3. **Verde como única cor de ação.** Estes elementos passam de preto para `--color-action` (#1F4438), com hover em `--color-action-hover`:
   - o bloco "Atendimento exclusivo";
   - o manifesto da página A Esméra;
   - o botão "Adicionar ao carrinho" do modal;
   - o botão "Ver detalhes" da peça em destaque;
   - a paginação e o botão de resultados da coleção;
   - o fundo do rodapé e o botão da newsletter;
   - o botão do diálogo de favoritos;
   - o hover do WhatsApp fixo.

   O `theme-color` passa a ser areia.

   O preto continua só atrás das fotos de página inteira (hero, territórios, interlúdio de matéria). Ali ele serve de fundo enquanto a imagem carrega; em verde apareceria um flash.
4. **Texto secundário em AA.** `--muted` e `--accent` viram aliases de `--color-ink-2` e `--color-action`. Os cinzas próprios do card (#6f695e) e do rodapé (#74756f) passam a `--color-ink-2`. O CTA dos cards perdeu a opacidade .78 que o deixava abaixo de 4.5:1. O selo "Ampliar" do modal ganhou fundo mais denso.

## Verificação

- **Detector nas telas** (home, peças, modal e A Esméra, em 1280 e 390 px): 203 achados na Fase 0, 156 agora. **Contraste baixo: 29 → 0.**
- **Detector no código:** 365 achados (377 na Fase 0). Tamanhos de fonte fora da escala: 295, ficam para a Fase 2–3. Cores fora dos tokens: 66 → 62. O aviso de "fonte batida" (Inter) está silenciado porque a fonte foi confirmada por você.
- **Testes:** 193 passando. O teste de contraste agora resolve os aliases até o hexadecimal.
- **Console:** sem erros nas telas capturadas.
- **Teclado:** os três cards de categoria recebem foco com o nome certo, e Esc fecha o modal.
  - Sem anel de foco visível, antes desta fase também: o campo de e-mail do rodapé e o botão "Filtros". Entram na Fase 2.
- **Capturas:** `redesign/screenshots/fase-1-depois/` (375, 768 e 1440 px).
  - Comparações: `f1-home.png` e `f1-modal.png`.

## Para aprovar (nada disso foi aplicado)

Regra pedida: no máximo uma frase por bloco.

Alguns textos vêm do CMS (Payload), não do código:
- o hero;
- o título "Peças para permanecer";
- os cards de categoria.

Esses eu mudo no código só como texto-padrão, e você troca no painel; ou você me autoriza a editar o documento da home no CMS.

### 1. Cortes de texto (antes → depois)

"Permanecer" aparece três vezes nos dois primeiros blocos. A proposta deixa a palavra só no hero, onde ela é a ideia da marca.

| Bloco | Antes | Depois |
|---|---|---|
| Hero (título) | Matéria rara. Forma destinada a permanecer. | *sem mudança* |
| Peças para permanecer — rótulo | DESIGN & MATÉRIA MINERAL | *sai (vira o título)* |
| Peças para permanecer — título (CMS) | Peças para permanecer | Design e matéria mineral |
| Peças para permanecer — texto | Uma seleção de criações autorais em pedras naturais, onde cada matéria revela uma forma, um desenho e uma história própria. Objetos para compor espaços, guardar histórias e permanecer. | Criações autorais em pedra natural, em que cada matéria revela uma forma e uma história própria. |
| Atendimento exclusivo — texto | Para projetos especiais, desenvolvemos peças sob encomenda a partir do espaço, das medidas, do uso e da pedra escolhida. / Do desenho à definição do material, acompanhamos cada etapa para criar uma peça pensada para o seu ambiente. | Para projetos especiais, desenvolvemos peças sob encomenda a partir do espaço, das medidas, do uso e da pedra escolhida. |
| Vasos & Centros — texto (CMS) | Volumes onde matéria, proporção e gestos encontram equilíbrio | Volumes onde matéria, proporção e gestos encontram equilíbrio. *(só o ponto final, como nos outros dois cards)* |

Os demais blocos (Seleção, Peça em destaque, Nosso processo) já têm uma frase cada.

### 2. CTAs

Hoje há três verbos ("Descobrir", "Ver", "Converse"), três formas de caixa ("Descobrir Coleção", "Descobrir a seleção", "Ver coleção") e um rótulo que repete o título do card ("MESA & SERVIR").

**A — "Ver" em tudo que navega, com só a primeira letra maiúscula (recomendada).** É o verbo mais curto e já é o mais usado no site.

| Onde | Antes | Depois |
|---|---|---|
| Hero → /colecao | Descobrir Coleção | Ver a coleção |
| Peças para permanecer → #selection | Descobrir a seleção | Ver a seleção |
| Seleção → /colecao | Ver coleção | Ver a coleção |
| Cards de categoria | MESA & SERVIR (repete o título) | Ver peças |
| Peça em destaque | Ver detalhes | *sem mudança* |
| Atendimento exclusivo → WhatsApp | Converse com a Esméra sobre seu projeto. | Conversar sobre seu projeto |
| Pop-up Presenteáveis | Conhecer a coleção | Ver a coleção |

**B — "Descobrir" em tudo que navega.** Mantém o tom atual do hero, mas fica mais longo nos cards ("Descobrir peças").

**C — Só uniformizar a caixa e o card,** mantendo os verbos de hoje.

A caixa alta continua vindo do CSS, onde o estilo for de rótulo. No texto-fonte, tudo fica em caixa de frase.

### 3. Pop-up Presenteáveis

Comportamento atual:
- abre 1,5 s depois de carregar, em qualquer página, uma vez por sessão;
- cobre o hero na primeira visita;
- tem cantos arredondados, um corte curvo na foto e três ícones.

Captura: `fase-1-depois/popup-1440.png`.

**(a) Tirar o pop-up e fazer um bloco na home (recomendada).** A foto da caixa verde e o título "Presenteáveis" entram como um bloco entre "Peça em destaque" e "Matéria", com o link "Ver a coleção". O primeiro contato com o site volta a ser o hero, e a coleção continua no menu. Isso cria uma seção nova na home, então preciso do seu ok.

**(b) Manter o pop-up, abrindo só depois de rolar.** Ele abre depois de 60% da página ou na segunda página visitada, com cantos retos, sem o corte curvo e sem os ícones. É a mudança menor, mas o pop-up continua interrompendo a navegação.

## Pendente para a Fase 2

- Anel de foco no campo de e-mail do rodapé e no botão "Filtros".
- 295 tamanhos de fonte fora da escala e 62 cores fora dos tokens (lista em `redesign/detector/fase-1-depois-codigo.json`).
