# Checklist do deploy do redesign

O deploy acontece uma vez, quando todas as fases estiverem aprovadas (decisão de 06/12/2026).

## Estado do site no ar até lá

- O CMS (Payload, global `home`) já tem os textos da Fase 1, publicados em 06/12/2026. O site no ar ainda roda o código antigo e mostra "02 — A Maison" acima de "Design e matéria mineral": no código antigo, rótulo vazio cai no padrão. Mantido de propósito; o deploy resolve.
- Cópia da home anterior: `redesign/cms-backup/home-antes-fase-1.json`.

## No deploy

1. Juntar as branches das fases na ordem (`redesign/fase-0-base` → `fase-1-ajustes` → …) e abrir o PR para `main`.
2. Não incluir `static/tailwind.css` (o servidor de dev regenera).
3. Depois do merge, conferir se o Railway publicou o commit; ele não publica sozinho.
4. Na home publicada, conferir:
   - sem numeração nos rótulos;
   - sem rótulo acima de "Design e matéria mineral";
   - o bloco Presenteáveis no lugar do pop-up.
5. Se alguma fase tiver mudado outros textos no CMS, listar aqui antes do deploy.
