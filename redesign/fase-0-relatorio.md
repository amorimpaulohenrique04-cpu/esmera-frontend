# Fase 0 — Relatório

Branch `redesign/fase-0-base`, sobre `main` @ `62fe2bd`. Nada visível mudou.

## O que mudou

1. **PRODUCT.md e DESIGN.md** aprovados na raiz. Verde de ação `#1F4438`, texto secundário `#565954`.
2. **`static/css/tokens.css`**: fonte única das variáveis. 8 cores semânticas (`--color-*`), escala de tipo-alvo, espaço, raio 0, proporção 4:5 e easing. Os aliases antigos (`--muted`, `--accent`, `--black`…) mantêm os valores de antes; a Fase 1 os aponta para os tokens novos.
3. **35 hexadecimais soltos** viraram variáveis (exatos e quase-duplicados com ΔE ≤ 3). `frame-personalization` ficou de fora: ouro e prata ali são cores de moldura.
4. **Folhas reorganizadas** em `static/css/`, com a cascata preservada:

| Antes (22 folhas em `static/`) | Agora |
|---|---|
| master + finish + commerce-refine | `css/base.css` |
| matter-interaction + home-art-direction-v2 + home-length-refinement-v3 | `css/pages/home.css` |
| catalog-v2 + collection-filter-v3 + collection-pagination | `css/pages/colecao.css` |
| header + shell-cro-v1 | `css/shell.css` |
| motion-v2 + accessibility-p1-v1 | `css/motion.css` |
| product-card, product-modal, frame-personalization, gift-popup | `css/components/…` (só mudaram de pasta) |
| about-page, gift-line | `css/pages/a-esmera.css`, `css/pages/presenteaveis.css` |
| footer, mobile-recovery-v4 | `css/footer.css`, `css/mobile.css` |

   - 14 arquivos no lugar de 22 + 1. A home carrega 11 folhas em vez de 16.
   - **342 declarações mortas removidas** (mesma propriedade, mesmo seletor e mesma media query, redefinida mais abaixo no mesmo arquivo): 160 na base, 115 na home, 59 na coleção, 8 no shell.
   - Só fundi folhas que já carregavam em sequência. Agrupar por papel (como na proposta original da Opção A, com 9 arquivos) exigiria mudar a ordem da cascata; isso fica para quando as Fases 1–3 reescreverem cada componente, com verificação visual a cada passo.

5. **Testes e CI**: 193 testes passando. Os contratos que liam as folhas pelo nome foram apontados para os novos caminhos sem afrouxar nenhuma verificação; onde o teste protegia uma folha específica que agora está fundida, `tests/_css_segments.ts` recorta o trecho de origem. Os filtros de caminho de 3 workflows e 3 scripts de CI foram atualizados.

## Verificação

- Comparação de pixels (`redesign/scripts/diff.mjs`) em 375, 768 e 1440 px, 36 capturas, contra a referência tirada antes de qualquer mudança: diferença zero fora do ruído de carregamento. O ruído foi medido antes (duas capturas seguidas sem mudança): carrossel do hero, vídeos da seção de processo e fotos atrás do véu do modal.
- Detector nas telas: 190 (desktop) e 196 (mobile), igual ao antes.
- Detector no código, agora medindo contra o DESIGN.md: 295 tamanhos de fonte fora da escala, 66 cores fora dos tokens, 8 raios diferentes de zero. É a lista de trabalho das Fases 1–3.
- Console sem erros nas 8 telas.

## Achados novos

- **Fotos da página A Esméra vêm do Google Drive** (`drive.google.com/thumbnail`, fixas em `routes/pagina/a-esmera.tsx`). O Drive às vezes não entrega a imagem; em produção a página pode aparecer sem foto. Resolver na Fase 4, hospedando as imagens no CMS.
- **O CMS já tem os campos que o redesign precisa** (`esmeracms`, `src/collections/Products.ts`): `material`, `edition` ("Peça única"), `physicalSpecs` (altura, largura, profundidade em mm e peso em g) e `gallery.role` (capa, detalhe, contexto, escala). Na amostra da home, `material` está preenchido em 4 de 4 peças; `edition` e `physicalSpecs` em 0 de 4. A contagem completa entra na Fase 2.
- **O servidor de dev do Fresh guarda o tamanho dos estáticos na partida** e serve CSS vazio depois de uma edição. O script de screenshots agora aborta nesse caso; é preciso reiniciar o servidor depois de editar CSS.

## Folhas-fonte removidas (aprovado em 06/12/2026)

As 13 folhas já fundidas foram apagadas depois da aprovação. Testes e comparação visual repetidos sem diferença:

```
static/esmera-master.css
static/esmera-finish.css
static/esmera-commerce-refine.css
static/esmera-matter-interaction.css
static/esmera-home-art-direction-v2.css
static/esmera-home-length-refinement-v3.css
static/esmera-catalog-v2.css
static/esmera-collection-filter-v3.css
static/esmera-collection-pagination.css
static/esmera-header.css
static/esmera-shell-cro-v1.css
static/esmera-motion-v2.css
static/esmera-accessibility-p1-v1.css
```

O conteúdo de todas segue nos arquivos fundidos e no histórico do Git. `static/` agora só tem `tailwind.css` na raiz; todo o CSS próprio está em `static/css/`.

## Pendente

- Classes possivelmente mortas (76 candidatas em `redesign/css-cores-e-mortas.txt`): conferir uma a uma antes de propor remoção.
- 24 hexadecimais e 88 `rgba` funcionais ou que reprovam no contraste: tratados na Fase 1.
