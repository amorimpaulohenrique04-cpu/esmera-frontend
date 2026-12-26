# Fase 0 — Mapa da cascata e plano de redução do CSS

Levantamento feito em 05/12/2026 sobre `main` @ `62fe2bd`. Dados brutos: `redesign/css-map.json`, `redesign/css-cores-e-mortas.txt`, `redesign/mapa-cores.md`.

## O que existe

22 folhas próprias + `tailwind.css` (gerado pelo Tailwind/daisyUI, 453 regras). Não são 17: cinco carregam só em certas rotas. Ordem real de carga em `routes/_app.tsx`:

| # | Folha | Onde carrega | Regras | `!important` | Hex | Sobrescreve regras de |
|---|---|---|---|---|---|---|
| 1 | esmera-master.css | todas | 263 | 14 | 7 | — |
| 2 | esmera-finish.css | todas | 122 | 0 | 0 | master (51) |
| 3 | esmera-commerce-refine.css | todas | 110 | 0 | 0 | master (17), finish (6) |
| 4 | esmera-product-modal.css | sob demanda | 133 | 0 | 0 | — |
| 5 | esmera-matter-interaction.css | home | 17 | 1 | 0 | master, finish |
| 6 | esmera-home-art-direction-v2.css | home | 154 | 7 | 1 | master (43), finish (43) |
| 7 | esmera-home-length-refinement-v3.css | home | 157 | 8 | 0 | **art-direction-v2 (83)** |
| 8 | esmera-catalog-v2.css | coleção | 134 | 0 | 3 | — (minificada, 29 linhas) |
| 9 | esmera-collection-filter-v3.css | coleção | 92 | 1 | 1 | catalog-v2 (16) |
| 10 | esmera-collection-pagination.css | coleção | 26 | 0 | 0 | — |
| 11 | esmera-header.css | todas | 125 | 0 | 1 | — |
| 12 | esmera-shell-cro-v1.css | todas | 16 | 1 | 0 | commerce-refine, header |
| 13 | esmera-product-card.css | home, coleção, favoritos | 133 | 0 | 14 | — |
| 14 | esmera-frame-personalization.css | todas | 46 | 0 | 7 | — |
| 15 | esmera-motion-v2.css | todas | 76 | 9 | 1 | — |
| 16 | esmera-accessibility-p1-v1.css | todas | 2 | 0 | 0 | — |
| 17 | esmera-about-page.css | a-esmera | 140 | 1 | 0 | — |
| 18 | esmera-footer.css | todas | 80 | 1 | 10 | — |
| 19 | esmera-mobile-recovery-v4.css | todas | 53 | 5 | 0 | **home-length-v3 (41)** |
| 20 | esmera-gift-line.css | presenteáveis | 99 | 0 | 7 | — |
| 21 | esmera-gift-popup.css | todas | 45 | 0 | 7 | — |

Total sem o Tailwind: **2.023 regras, 48 `!important`, 45 hexadecimais e 88 `rgb/rgba` distintos.**

### Leituras

- **Camadas de remendo:** a home passa por 4 folhas em sequência (master → finish → art-direction-v2 → length-refinement-v3 → mobile-recovery-v4), cada uma desfazendo parte da anterior. A `length-refinement-v3` reescreve 83 regras da `art-direction-v2`; a `mobile-recovery-v4` reescreve 41 da `length-refinement-v3`.
- **`:root` espalhado:** variáveis definidas em master (40), motion-v2 (13), gift-line (11), header (9), product-card (7), footer e gift-popup (6), modal (5).
- **Contraste:** o `--muted` (#62645F) já passa no AA (5,26:1 na areia). O que reprova são hexadecimais soltos fora do token: `#6f695e`, `#74756f`, `#85867f`.
- **Classes possivelmente mortas:** 76 nomes de classe não aparecem em nenhum `.ts/.tsx/.json`. Parte é montada dinamicamente (`is-${estado}`, `esv-provenance-stage-${etapa}`, `is-gold`/`is-silver`), então cada uma precisa ser conferida antes de sair. Lista em `redesign/css-cores-e-mortas.txt`.
- **Contratos de teste:** 16 arquivos de teste e de CI leem as folhas pelo nome ou conferem a ordem de carga no `_app.tsx`. Linha de base: 193 testes passando.

## Proposta de estrutura (para aprovar antes de fundir ou apagar)

**Opção A — recomendada: 5 camadas com carga por rota mantida.** Menos folhas sem perder o carregamento condicional que já existe.

```
static/css/
  tokens.css        ← :root único (8 cores, tipo, espaço, raio, proporção, easing) + aliases antigos
  base.css          ← @font-face, reset, body, foco, reduced-motion   (master-base, accessibility-p1, motion-v2-base)
  layout.css        ← header, footer, shell                             (header, shell-cro, footer, partes de commerce-refine)
  components.css    ← card, filtro, paginação, moldura, pop-up          (product-card, collection-filter, pagination, frame, gift-popup)
  modal.css         ← continua sob demanda                              (product-modal)
  pages/home.css    ← funde matter, art-direction-v2, length-v3 e o trecho de home da mobile-recovery-v4
  pages/colecao.css ← catalog-v2 (desminificada)
  pages/a-esmera.css, pages/presenteaveis.css
```

De 22 para 9 folhas. A fusão das camadas da home é onde há mais ganho (cerca de 125 regras sobrescritas deixam de existir).

**Opção B — conservadora:** só cria `tokens.css`, troca os hexadecimais por variáveis e funde as quatro camadas da home. As demais folhas ficam como estão. Menos risco, menos ganho.

**Opção C — Tailwind:** migrar tudo para utilitárias. Não recomendo: reescreve 2.000 regras sem ganho visual e conflita com o prefixo `esv-` usado nos componentes.

## Ordem de execução (depois da aprovação)

1. `tokens.css` carregado primeiro; troca dos 21 hexadecimais com ΔE ≤ 3 (ver `redesign/mapa-cores.md`). Screenshot de comparação: diferença zero ou desprezível.
2. Fusão das camadas, uma por commit, com screenshot e `deno test` a cada passo; testes de contrato atualizados junto.
3. Remoção de classes mortas só depois de conferidas uma a uma, com a lista aprovada.
