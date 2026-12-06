# Fase 2 — Relatório (página de coleção)

Branch `redesign/fase-2-colecoes`. Commits `e6c7ef4`, `94c98a5`, `ebac0f7`, `49c1f56`, `0c976c3`, `f084f65`. Não enviado ao GitHub.

Mock aprovado: `redesign/mock/fase-2-colecao-1440.png`, `fase-2-colecao-375.png` e `fase-2-gaveta-filtros.png` (Figma, "Coleção · Redesign").

## O que mudou

1. **Card horizontal (3:2).**
   - Matéria em caixa alta, nome e preço.
   - O card inteiro abre o modal. Sem parcelamento e sem botão no card.
   - Favorito só como ícone, no hover.
   - Grade: 3 colunas no desktop, 2 no tablet, 1 no celular.
2. **Abertura dividida.** À esquerda, foto de ambiente. À direita:
   - Início / Coleções;
   - nome da coleção (Inter Light);
   - a linha de texto, quando a categoria tem descrição no CMS;
   - a contagem de peças.

   Sem foto, a abertura é só texto.
3. **Fotos de ambiente (opção A).** Só fotos que a home já publica:

   | Coleção | Foto |
   |---|---|
   | Peças | trio de vasos verdes |
   | Vasos & Centros | trio de vasos verdes, a mesma da home |
   | Lavabo | conjunto de lavabo verde |
   | Mesa & Servir | conjunto de lavabo verde, a mesma da home |
   | Bandejas | bandeja verde, a mesma da home |
   | Esculturas | escultura Alma Leve |

   As subcategorias herdam a foto da coleção-mãe. A imagem cadastrada na categoria do CMS tem prioridade.
4. **Barra fixa.**
   - À esquerda, as subcategorias como opções em caixa alta, com marca redonda; a atual vem preenchida.
   - À direita: Filtrar +, Ordenar ⌄ e Buscar.
   - No celular são duas linhas: as opções (rolagem lateral) e depois contagem, Filtrar, Ordenar e Buscar.
   - Quando há mais subcategorias do que cabe, a lista some suave na borda e a atual é trazida para a área visível.
5. **Foto na grade.**
   - Depois de 6 peças entra uma foto vertical (1 coluna × 2 linhas) de uma coleção vizinha, com "Ver peças".
   - Não aparece com busca ou filtro ativos.
6. **Ver mais.** "24 de 137 peças", linha de progresso e botão com contorno. Coleções de até 30 peças chegam inteiras.
7. **Gaveta de filtros.**
   - Cabeçalho "Filtrar" / "Fechar ×".
   - Linhas de 44 px, com o selecionado em verde.
   - Rodapé "Limpar" / "Ver N peças".
   - Prende o foco, fecha com Esc e devolve o foco ao botão.
8. **Rodapé.** O campo de e-mail ganhou anel de foco.

## Verificação

- **Detector nas telas** (Peças, Lavabo e Esculturas, em 1280 e 390 px): 19–22 achados na Fase 1, **11–12** agora.
  - O que sobra é o rodapé (texto pequeno e kicker), que fica para a Fase 4.
  - Também sobra a paleta creme, que é decisão fixa.
- **Detector no código:** 350 achados, eram 365 na Fase 1.
- **Testes:** 195 passando. Novos: o contrato do card e as fotos de ambiente (`collection_ambient_test.ts`).
- **Teclado:**
  - Filtrar abre a gaveta e prende o foco; Esc fecha e devolve o foco a Filtrar.
  - A busca abre com foco no campo.
  - O card abre o modal pelo Enter.
- **Console:** sem erros em 375, 768 e 1440 px.
- **Contraste:** textos em `--color-ink` e `--color-ink-2` sobre o areia, no mínimo 5,7:1 (AA).
- **Capturas:** `redesign/screenshots/fase-2-layout/` (topo, gaveta e busca em 375, 768 e 1440 px; página inteira em 1440 e 375 px).

## Para você decidir ou preencher

- **Uma linha por coleção.** A abertura mostra a descrição da categoria no CMS. Hoje nenhuma coleção tem texto, então a abertura mostra só nome e contagem. Quando quiser, escreva no painel (campo "Descrição" da categoria).
- **Fotos próprias por coleção.** Para trocar a foto de uma coleção, cadastre a imagem na categoria do CMS, que passa na frente. As 11 subcategorias de Lavabo e as de Peças sem foto própria (Objetos de Design, Objetos & Atmosfera) usam hoje a foto da coleção-mãe.
- **8 peças sem matéria cadastrada** (o card fica sem a linha de cima):
  - escultura-turmalina-negra-com-feldspato-e-libelula-2;
  - luz-serena, luz-plena, luz-maior;
  - brisa;
  - palavra-de-luz-grande, palavra-de-luz-pequena;
  - duo-de-vasos-raizes-em-bege-bahia.
- **Presenteáveis** usa um layout editorial próprio, com parcelamento e botão. Ficou fora desta fase.

## Auditoria de recorte (registro)

Com o card em 4:5, 59 de 139 capas seriam cortadas. Com o card em 3:2, o formato das capas, nenhuma é cortada.

A única exceção é a capa vertical de `saboneteira-em-barra-esmeralda-composicao-g` (1200×1696). Ela aparece inteira (`contain`) e o ajuste fica em `lib/esmera/cardFocus.ts`.

A lista das 59 está em `redesign/fase-2-recorte-4x5.txt`, caso o card volte a ser vertical.
