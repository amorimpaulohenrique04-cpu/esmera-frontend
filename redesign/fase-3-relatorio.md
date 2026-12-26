# Fase 3 — Relatório (modal da peça)

Branch `redesign/fase-3-modal`, sobre `redesign/fase-2-colecoes`. Commits `3423626` (carrinho) e `ee3831a` (modal). Não enviado ao GitHub.

O mock foi aprovado com quantidade e nota: `redesign/mock/fase-3-modal-1440.png` e `fase-3-modal-375.png`. O "antes" está em `fase-3-modal-antes-1440.png`.

## O que mudou

1. **Galeria.**
   - A foto ocupa toda a altura do modal, sobre o areia escuro.
   - Embaixo ficam as miniaturas (uma por quadro), a posição "01 — 03" e as setas.
   - "Ampliar" aparece no hover ou no foco e abre o visualizador, que continua como antes.
   - No tablet e no celular, a foto fica em 3:2 com rolagem lateral, e a posição vai para o canto de cima.
2. **Coluna da peça**, de cima para baixo:
   - matéria em caixa alta (alinhada ao "Fechar");
   - nome;
   - subtítulo;
   - preço com parcelamento ao lado;
   - **Descrição** (aberta) e **Detalhes** (código, categoria, material e medidas, quando existem), que abrem e fecham com + / −;
   - recomendações, como antes.
3. **Quantidade + Adicionar ao carrinho.**
   - O seletor vai de 1 a 20 e volta a 1 a cada peça aberta.
   - O carrinho já guardava quantidade; agora o evento de adicionar leva o número escolhido.
   - Checkout, preços, WhatsApp e analytics não mudaram. A mensagem sai como "3x Kit Lavabo em Bege Bahia — R$ 2.670,00 / Subtotal estimado: R$ 8.010,00".
4. **Nota (texto aprovado).**
   - Título: a situação da peça vinda do CMS (Disponível para aquisição, Peça única, Sob encomenda, Edição limitada ou Acervo).
   - Texto: "O pedido é finalizado pelo WhatsApp, com atendimento da Esméra."
   - No desktop fica sob o botão. No tablet e no celular fica no texto, e a barra fixa leva só quantidade e botão.
5. **Fechar** em texto ("FECHAR ×"), no lugar do círculo.
6. **Medidas.** Aparecem em Detalhes quando a peça tem altura ou largura cadastradas (hoje, 1 de 139).

## Verificação

- **Fluxo completo:**
  - abrir pelo teclado;
  - quantidade 3;
  - adicionar: o carrinho mostra 3 e o WhatsApp leva "3x" e o subtotal certo;
  - reabrir: a quantidade volta a 1;
  - Esc fecha e o foco volta ao card.
- **Teclado:**
  - o foco abre em "Fechar";
  - a ordem segue foto, miniaturas, setas, Descrição, Detalhes, recomendações, quantidade e Adicionar;
  - Enter abre e fecha as seções.
- **Testes:** 195 passando.
  - O contrato do modal fixava a fórmula antiga de largura (`132dvh`). Passou a fixar a nova (`150dvh`, altura até 820 px), com o mesmo objetivo: largura limitada pela altura da tela.
  - Ganhou checagens de seções, quantidade, miniaturas e nota.
- **Orçamento de CSS do modal:** 22 KB → 28 KB (o arquivo tem 27,4 KB). Não há regra sem uso no arquivo; o aumento vem das miniaturas, seções, quantidade e nota.
- **Detector no código do modal:** 24 → 28 achados. Todos são tamanhos fora da escala do DESIGN.md (11–14 px, os mesmos rótulos do resto do site) ou cores de sombra e véu. Nenhum é de layout ou contraste.
- **Contraste:** texto 13,2:1, texto secundário 6,2:1 (5,7:1 no areia escuro), botão verde 9,5:1.
- **Console:** sem erros em 375, 768 e 1440 px, inclusive abrindo pelo Presenteáveis.

## Observações

- Peças sem matéria (8) mantêm a linha vazia no topo para o nome não encostar no "Fechar".
- As recomendações continuam abaixo de Detalhes; no desktop aparecem ao rolar a coluna.
