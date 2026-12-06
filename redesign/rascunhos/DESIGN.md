---
name: Esméra
description: Objetos e esculturas em pedra natural brasileira. A pedra fala; o texto informa.
colors:
  bg: "#F3F0E8"
  bg-alt: "#E9E5DC"
  ink: "#262724"
  ink-2: "#565954"
  line: "rgba(38, 39, 36, .16)"
  action: "#1F4438"
  action-hover: "#173A33"
  inverse: "#F3F0E8"
typography:
  display:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "clamp(40px, 5.5vw, 84px)"
    fontWeight: 300
    lineHeight: 1.02
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "clamp(28px, 2.4vw, 38px)"
    fontWeight: 300
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  subtitle:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "-0.005em"
  body:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.14em"
rounded:
  none: "0"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
  "16": "64px"
  "24": "96px"
  "32": "128px"
  page-x: "clamp(32px, 5vw, 80px)"
  section-y: "clamp(128px, 10vw, 192px)"
  grid-gap: "clamp(20px, 1.8vw, 28px)"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.inverse}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "16px 28px"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
  button-secondary:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 0"
  product-card:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
  section-inverse:
    backgroundColor: "{colors.action}"
    textColor: "{colors.inverse}"
---

# Design System: Esméra

> **Rascunho para aprovação (Fase 0).** Descreve o sistema-alvo do redesign de refinamento. Os valores de cor `ink-2`, `action` e `action-hover` são propostas e estão marcados abaixo; o resto parte do que já existe no `:root` de `esmera-master.css`.

## Overview

Uma galeria silenciosa para pedra natural. Fundo areia uniforme, foto grande com o veio visível, texto curto e factual, uma única cor de ação no verde da marca. O ritmo é de revista: blocos de respiro alternados com momentos de imagem grande — nunca o mesmo vazio do começo ao fim. Refinamento, não reinvenção: menos elementos, mais bem resolvidos.

## Colors

Oito tokens. Nada fora deles em texto, fundo, linha ou botão.

### Primary

- **action `#1F4438`** — verde profundo da marca. Botão primário, link ativo, seção escura ("Atendimento exclusivo", Presenteáveis). Contraste 9,5:1 com a areia nos dois sentidos. *Proposta:* hoje o site usa dois verdes (`--accent #2D6A63`, 5,5:1, e `--product-card-cta #1F4438`); recomendo o mais profundo por estar mais perto do logo e dar folga no contraste. Alternativa: `#2D6A63`.
- **action-hover `#173A33`** — um passo mais escuro (já existe na linha Presenteáveis).

### Neutral

- **bg `#F3F0E8`** — areia, fundo de tudo.
- **bg-alt `#E9E5DC`** — areia escura, para alternar seções e áreas de foto.
- **ink `#262724`** — texto principal (13,2:1).
- **ink-2 `#565954`** — texto secundário: parcelamento, rodapé, rótulos. *Proposta:* um tom acima do `#62645F` atual; passa a 6,3:1 na areia e 5,7:1 na areia escura.
- **line `rgba(38, 39, 36, .16)`** — fios de 1px.
- **inverse `#F3F0E8`** — texto sobre o verde.

### Named Rules

- **Preto não é bloco.** `#111210` sai de botões, blocos e `theme-color`; fica só como texto, se necessário.
- **Exceções funcionais, fora da paleta e locais ao componente:** vermelho de erro de formulário (`#B3261E`) e as cores que representam acabamentos físicos de moldura (ouro e prata na personalização). Não se usam em mais nada.
- **Sem gradientes, sem sombras, sem cores novas.**

## Typography

Inter, sem serifa, em dois pesos: 300 para display e títulos, 400 para todo o resto. O peso 500 sai (hoje é o mais usado, em rótulos e botões), o que também elimina um arquivo de fonte.

### Hierarchy

| Papel | Tamanho | Peso | Entrelinha | Espaçamento |
|---|---|---|---|---|
| Display | clamp(40px, 5.5vw, 84px) | 300 | 1,02 | −0,025em |
| Título | clamp(28px, 2.4vw, 38px) | 300 | 1,12 | −0,015em |
| Subtítulo | 18px | 400 | 1,35 | −0,005em |
| Texto | 15px | 400 | 1,6 | 0 |
| Rótulo | 12px, caixa alta | 400 | 1,3 | 0,14em |

Hoje há mais de 30 tamanhos, incluindo 8px, 9px e 10px. Nada abaixo de 12px.

### Named Rules

- **Rótulo em caixa alta só para navegação e matéria do produto.** Nunca numeração de seção nem sobretítulo decorativo.
- **Texto corrido com no máximo ~65 caracteres por linha.**
- **Títulos grandes:** tracking levemente negativo e entrelinha justa.

## Layout

- Margem lateral `--page-x` (32–80px), respiro de seção `--section-y` (128–192px), largura máxima 1600px, gap de grid 20–28px.
- Escala de espaço em múltiplos de 4px (`--space-1` a `--space-48`), como já existe.
- Catálogo: 3 colunas no desktop, 2 no mobile.
- Alternar respiro com imagem grande: a cada 6–9 produtos, um card editorial de 2 colunas.

## Elevation & Depth

Plano. Nenhuma sombra; a separação vem de fio de 1px (`line`) ou da troca `bg` → `bg-alt`. Sobreposições (modal, gaveta de filtros) usam véu de `ink` translúcido, sem blur.

## Shapes

Cantos retos em tudo (raio 0), inclusive pop-up, botões, campos, miniaturas e o botão de fechar. Hoje convivem `999px`, `50%`, `22px`, `6px` e `3px`.

Imagem de catálogo em 4:5 em pé, peça ocupando 60–70% do quadro, fundo neutro. Hoje convivem 4:3, 3:2, 3:4, 4:5, 6:7 e 16:11.

## Components

### Buttons

- **Primário:** verde cheio, texto areia, rótulo 12px caixa alta, cantos retos. Um por tela de decisão.
- **Secundário:** texto com sublinhado de 1px, sem caixa.
- Foco visível em todos (anel de 2px em `ink` com afastamento).

### Cards / Containers

- **Card de produto:** foto 4:5, nome, matéria, preço. Segunda foto no hover (desktop), favorito só no hover. Sem botão de carrinho e sem parcelamento no card. O card inteiro abre o modal.
- **Card editorial:** ocupa 2 colunas, foto de ambiente ou macro de pedra.

### Navigation

- Barra de coleção numa linha de texto (`21 peças · Filtrar · Ordenar`), fixa ao rolar; filtros em gaveta lateral.
- Subcategorias como linha de links de texto sob o título da coleção.

### Modal de produto

Imagem com ~62% da largura e painel com ~38% no desktop; tela cheia com foto 4:5 e swipe no mobile. Ordem: nome → matéria, preço → descrição curta → fatos (Medidas · Peso · Origem · Cuidados, só os que existirem) → botão verde → uma linha sobre a finalização pelo WhatsApp.

## Do's and Don'ts

### Do:

- Mostrar a pedra grande, com o veio visível.
- Escrever fato: nome da pedra, origem, medida, peso.
- Usar só os oito tokens de cor e os cinco tamanhos de tipo.
- Respeitar `prefers-reduced-motion`; movimento com `--ease-esmera`, sem bounce.

### Don't:

- Trocar a Inter ou adicionar fonte serifada.
- Usar preto em bloco ou botão, gradiente, sombra ou cor nova.
- Numerar seções ("03 — SELEÇÃO") ou pôr sobretítulo que não acrescenta informação.
- Arredondar cantos.
- Inventar medida, origem, depoimento ou texto da marca.

### Achados do detector aceitos por decisão da marca

`overused-font` (Inter) e `cream-palette` (areia) são escolhas fixas da Esméra e não devem ser "corrigidos".
