# Serviços pagos (Stripe) — como ativar

Pedido do Rafael (2026-12-22): a maioria das consultorias é gratuita (funil de
seguro de vida/aposentadoria); serviços pagos ficam numa área separada,
`/servicos-pagos.html`, com cobrança via Stripe.

## Estado atual (preparado, NÃO publicado)

- Página pública `public/servicos-pagos.html`: separa **Consultoria gratuita**
  (Calendly) de **Serviços pagos** (lista editável).
- Lista em `public/servicos-pagos-config.js`, **vazia de propósito**: nenhum
  serviço, preço ou link foi inventado. Sem itens, a página mostra
  "Valor sob consulta" e nenhum botão de pagamento.
- Renderização em `public/servicos-pagos.js`: botão "Pagar com Stripe" só
  aparece para link HTTPS oficial do Stripe (`buy.stripe.com`,
  `checkout.stripe.com`, `invoice.stripe.com`); qualquer outro link é
  recusado e vira "Solicitar este serviço".
- Retorno do checkout: configurar no Stripe o redirecionamento pós-pagamento
  para `https://www.affinityfc.org/servicos-pagos.html?pagamento=sucesso`
  (e cancelamento, se aplicável, `?pagamento=cancelado`). A página **não**
  afirma pagamento confirmado — a confirmação oficial é o recibo do Stripe.
- Verificado em 2026-12-22: o Worker `affinity-financial-staging` **não tem**
  secret do Stripe (secrets existentes: `ADMIN_PASSWORD`, `JWT_SECRET`,
  `WHATSAPP_BRIDGE_SECRET`). Nenhuma chave secreta está no repositório.
- GA4: o injetor `affinity-ga4-injector` ainda não tem rota para a página
  nova. **Na publicação**, adicionar a rota
  `www.affinityfc.org/servicos-pagos.html` (mesmo padrão de
  `rafael-cunha.html`). Não adicionar antes de publicar.

## Caminho recomendado: Payment Links (sem chave secreta)

1. Rafael define: quais serviços, o que está incluído em cada um, valor,
   condições de cancelamento/reembolso.
2. Na conta Stripe da Affinity, criar produto + preço de cada serviço e um
   **Payment Link** por serviço (ou fatura, para cobrança avulsa nominal).
   Configurar o redirecionamento de sucesso acima e o recibo por e-mail.
3. Colar nome/descrição/valor/link em `servicos-pagos-config.js`
   (formato de exemplo comentado no próprio arquivo), PR para `integracao`,
   testes verdes, publicação só com OK do Rafael.

Payment Link é link público: pode ficar no site. Chave secreta do Stripe
nunca vai para o repositório nem para o navegador.

## Alternativa futura: Checkout Session server-side

Equivalente ao sample padrão do Stripe Checkout (botão → sessão com Price ID
→ success/cancel), adaptado ao Worker: rota autenticada/validada no Worker
criando a sessão com `STRIPE_SECRET_KEY` guardada como **secret do Worker**
(Cloudflare), Price IDs definidos pelo Rafael, e webhook com
`STRIPE_WEBHOOK_SECRET` para confirmar pagamento antes de liberar qualquer
serviço. Só implementar se o Rafael pedir esse fluxo (ex.: preço dinâmico ou
liberação automática pós-pagamento) — hoje não há secret nem preços, então
nada disso foi criado.
