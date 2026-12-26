# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Consumidor de alto padrão** que compra para a própria casa: chega pelo Instagram ou por indicação, olha a peça no celular e decide com calma.
- **Arquitetos e decoradores** que especificam peças para projetos de clientes: precisam de matéria, medida e disponibilidade sem perguntar.
- **Quem compra presente**: quer uma peça pronta para presentear, com embalagem, numa faixa de preço clara (linha Presenteáveis).

Todos finalizam a compra conversando com a equipe pelo WhatsApp; o site é a vitrine e a seleção, não um checkout.

## Product Purpose

A Esméra vende objetos, kits de lavabo, vasos, bandejas e esculturas em pedra natural brasileira, de R$ 130 a R$ 3.100. O site existe para que a peça seja vista com a seriedade de um objeto raro e para que o visitante monte uma seleção e chegue ao atendimento já sabendo o que quer. Sucesso é uma conversa de WhatsApp que começa com uma seleção concreta.

## Positioning

Peças em pedra natural brasileira, muitas únicas, cada uma com a matéria nomeada: rocha de esmeralda, serpentinita, Bege Bahia, turmalina negra, selenita, mica, fuchsita, calcita, dolomita, jadeíta. As esculturas combinam mineral bruto com pequenas figuras banhadas a ouro (borboleta, libélula, abelha) sobre base de acrílico. A matéria é o produto: a pedra fala, o texto informa.

## Operating Context

- Catálogo servido pelo Payload CMS (`esmera-cms-production.up.railway.app`), lido no servidor pelos loaders em `loaders/Esmera` e `lib/payload`. O CMS é a fonte de nome, preço, categoria, imagens e descrição.
- Seleção (carrinho) guardada no navegador; a finalização monta a mensagem e abre o WhatsApp.
- Ficha de produto em modal sobre a coleção (`/colecao…?produto=<slug>`).
- Favoritos, personalização de moldura em algumas peças, formulário de contato no rodapé.
- Frontend em deco.cx sobre Fresh 1.7 (Deno), publicado no Railway; o deploy não é automático a partir do merge.

## Capabilities and Constraints

- Finalização sempre pelo WhatsApp, com atendimento. Não há pagamento no site.
- Preço exibido com parcelamento ("ou 5x de…").
- Ficha de produto é modal, não página dedicada (decisão da marca).
- Dados ainda não estruturados no CMS: medidas, peso, origem da pedra, marcação de exemplar único, matéria como campo próprio. Hoje medidas aparecem dentro da descrição.
- Não se sabe ainda se existem originais de foto em alta resolução; as servidas têm 1440 × 961.
- Qualquer mudança de nome, preço, categoria ou descrição é feita no CMS com a cliente, nunca no frontend.

## Brand Commitments

- Nome: Esméra. Logo manuscrito com a assinatura "Esculpida na essência" — não se altera.
- Tipografia sem serifa (Inter). Nenhuma fonte serifada.
- Paleta areia (`#F3F0E8` / `#E9E5DC`) com o verde da marca.
- Proposta editorial: ritmo de revista, muito respiro, imagens grandes.
- Tom: silencioso, material, preciso. Fato no lugar de slogan; uma frase por bloco.

## Evidence on Hand

- Fotos de ambiente das peças e fotos reais do processo (garimpo, lapidação, equipe) — são os ativos mais fortes.
- Catálogo com cerca de 139 peças publicadas.
- Fotos de catálogo sem padrão (fundo cinza-lilás, mãos, caixa ao fundo), em 3:2.
- Ausências que nenhum trabalho pode preencher inventando: medidas e peso estruturados, origem de cada pedra, quais peças são únicas, texto institucional novo da página A Esméra, depoimentos.
- Problemas de catálogo conhecidos (só relatar; a correção é da cliente): duplicados com preços diferentes (Kit Lavabo em Bege Bahia R$ 2.670 e R$ 1.580; Kit Lavabo Dolomita Amarela R$ 960 e R$ 980; Escultura Turmalina Negra com Feldspato e Libélula repetida), grafia "Fushita"/"Fuschita" (correto: Fuchsita), Difusor em Bege Bahia sem foto, itens que não são kit dentro de Kits.

## Product Principles

1. **A pedra é a protagonista.** Tudo em volta da peça existe para ela ser vista.
2. **Fato no lugar de slogan.** Nome da pedra, origem, medida e peso valem mais que adjetivo.
3. **Comprar sem atrito.** O visitante sabe desde o modal que a compra termina em atendimento.
4. **Menos coisas, mais bem feitas.** Refinar e cortar antes de acrescentar.
5. **Nada inventado.** Dado que não existe no CMS não aparece.

## Accessibility & Inclusion

WCAG 2.2 AA: contraste de texto, navegação por teclado completa (Tab, Esc fecha o modal, setas trocam a foto), foco visível e devolvido ao fechar o modal, `prefers-reduced-motion` respeitado.
