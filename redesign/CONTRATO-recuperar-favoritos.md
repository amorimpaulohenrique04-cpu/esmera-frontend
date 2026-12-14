# Contrato — recuperar favoritos pelo WhatsApp

Em `/favoritos`, quando o cliente não está identificado neste aparelho e a
lista está vazia, o site mostra uma opção discreta: "Já salvou peças antes?
Informe seu WhatsApp para recuperar sua seleção." O cliente informa o número e
recebe um código de 4 dígitos no WhatsApp. Com o código certo, nome e peças
voltam para o aparelho.

O site já está pronto, mas o recurso fica **desligado**. O CMS precisa publicar
as duas rotas abaixo e ter um provedor de envio no WhatsApp. Só então se liga
`ESMERA_FAVORITES_RECOVERY=1` no ambiente do site.

## O que já existe no site

| Peça | Arquivo |
|---|---|
| Opção e etapas (número → código) | `components/esmera/FavoritesRecovery.tsx` |
| Ligação no estado vazio | `islands/FavoritesPage.tsx` |
| Proxy same-origin para o CMS | `routes/api/esmera-favorites-recovery.ts` |
| Interruptor e tipos | `lib/esmera/favoritesRecovery.ts` |
| Estilo | `static/css/components/esm-favorites.css` (`.esm-recover*`) |

## Rotas que o CMS precisa publicar

Base: `PAYLOAD_API_URL`. Corpo e resposta em JSON. O telefone chega em E.164
(`+5587999998888`), o mesmo formato que `/api/storefront/leads` já recebe.

### `POST /api/storefront/leads/recovery/start`

Pedido: `{ "phone": "+5587999998888" }`

- Se existir um lead com esse telefone e ao menos um favorito, gera um código de
  4 dígitos e o envia pelo WhatsApp.
- **A resposta é a mesma, exista ou não lista para o número**:
  `200 { "resendAfter": 30 }`. Assim ninguém descobre quais números são
  clientes.
- Limite atingido: `429 { "retryAfter": <segundos> }`.

### `POST /api/storefront/leads/recovery/verify`

Pedido: `{ "phone": "+5587999998888", "code": "4821" }`

- Código certo: `200 { "name": "Ana Souza", "productIds": ["645", "650"] }`.
  O código é consumido e não serve de novo.
- Código errado: `400 { "error": "invalid_code", "attemptsLeft": 3 }`.
- Código vencido: `400 { "error": "expired" }`.
- Tentativas esgotadas: `429 { "error": "too_many_attempts" }`.

## Regras de segurança (obrigatórias no CMS)

1. Guardar só o **hash** do código (com sal), nunca o código em texto.
2. O código vale **10 minutos** e serve uma única vez.
3. Até **5 tentativas** por código; depois, o código é invalidado.
4. Até **3 envios por número por hora** e um limite por IP, para não virar
   ferramenta de spam nem gerar custo no WhatsApp.
5. Nome e lista só saem na resposta do `verify` com o código certo, nunca no
   `start`.
6. Comparar o código em tempo constante.
7. Registrar os pedidos sem gravar o código.

## Envio no WhatsApp

Exige a API oficial do WhatsApp Business (Cloud API) com um **modelo de
autenticação** aprovado pela Meta, ou outro provedor que a Esméra contratar.
Sugestão de texto do modelo:

> {{1}} é seu código para recuperar seus favoritos na Esméra. Ele vale por
> 10 minutos. Se não foi você, ignore esta mensagem.

## Comportamento no site depois da confirmação

- As peças do servidor se somam às que já estiverem no aparelho.
- O nome e o número ficam salvos como perfil (`esmera:wishlist-profile`), então
  o próximo coração não pede o cadastro de novo.
- Sem o interruptor ligado, a rota do site responde 404 e a opção não aparece.
