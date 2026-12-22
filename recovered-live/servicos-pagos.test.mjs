import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
await import('./public/servicos-pagos.js');
const { validStripeLink, renderServices, paymentBanner } = globalThis.AffinityPaidServices;

// Pedido Rafael 2026-12-22: area separada de servicos pagos (Stripe), sem
// confundir com a consultoria gratuita (funil seguro/aposentadoria).
// Sem preco inventado e sem chave secreta: lista editavel vazia ate o
// Rafael definir servicos/valores e gerar os Payment Links.

test('pagina separa consultoria gratuita (Calendly) de servicos pagos', async () => {
  const page = await readFile(new URL('./public/servicos-pagos.html', import.meta.url), 'utf8');
  assert.match(page, /rel="canonical" href="https:\/\/www\.affinityfc\.org\/servicos-pagos\.html"/);
  assert.ok(page.includes('Consultoria gratuita'));
  assert.ok(page.includes('https://calendly.com/affinityfc/consultoria-gratuita'));
  assert.ok(page.includes('Serviços pagos'));
  assert.ok(page.includes('Valor sob consulta'));
  assert.ok(page.includes('/servicos-pagos-config.js'));
  assert.ok(page.includes('/servicos-pagos.js'));
  // Nenhum preco publicado e nenhuma chave Stripe na pagina.
  assert.doesNotMatch(page, /\$\s?\d/);
  assert.doesNotMatch(page, /sk_(live|test)_/);
  assert.doesNotMatch(page, /buy\.stripe\.com\/[A-Za-z0-9]/);
});

test('config nasce vazia: nenhum servico, preco ou link inventado', async () => {
  const config = await readFile(new URL('./public/servicos-pagos-config.js', import.meta.url), 'utf8');
  assert.match(config, /window\.AFFINITY_PAID_SERVICES = \[\];/);
  assert.doesNotMatch(config, /sk_(live|test)_/);
  assert.doesNotMatch(config, /\$\s?\d/);
});

test('lista vazia mostra valor sob consulta e nenhum botao de pagamento', () => {
  for (const input of [[], null, undefined, [{ name: '  ' }]]) {
    const html = renderServices(input);
    assert.ok(html.includes('Valor sob consulta'));
    assert.ok(!html.includes('Pagar com Stripe'));
    assert.ok(!html.includes('stripe.com'));
  }
});

test('servico com Payment Link Stripe valido ganha botao de pagamento', () => {
  const html = renderServices([
    {
      name: 'Servico exemplo',
      description: 'Descricao exemplo',
      priceLabel: 'Valor definido pelo Rafael',
      stripePaymentLink: 'https://buy.stripe.com/exemplo123',
    },
  ]);
  assert.ok(html.includes('Servico exemplo'));
  assert.ok(html.includes('href="https://buy.stripe.com/exemplo123"'));
  assert.ok(html.includes('Pagar com Stripe'));
  assert.ok(html.includes('rel="noopener"'));
});

test('link fora do Stripe ou inseguro nunca vira botao de pagamento', () => {
  for (const link of [
    'https://evil.example/pagar',
    'https://buy.stripe.com.evil.example/x',
    'http://buy.stripe.com/x',
    'javascript:alert(1)',
    '',
    null,
  ]) {
    assert.equal(validStripeLink(link), null, String(link));
    const html = renderServices([{ name: 'Servico', stripePaymentLink: link }]);
    assert.ok(!html.includes('Pagar com Stripe'), String(link));
    assert.ok(html.includes('Solicitar este serviço'), String(link));
    assert.ok(html.includes('Valor sob consulta'), String(link));
  }
  assert.equal(
    validStripeLink('https://invoice.stripe.com/i/exemplo'),
    'https://invoice.stripe.com/i/exemplo'
  );
});

test('conteudo da lista e escapado (sem HTML injetado)', () => {
  const html = renderServices([
    { name: '<script>alert(1)</script>', description: '<img src=x onerror=alert(1)>' },
  ]);
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('retorno do checkout nao afirma pagamento confirmado', () => {
  const ok = paymentBanner('?pagamento=sucesso');
  assert.ok(ok.includes('recibo do Stripe'));
  assert.ok(!/pagamento confirmado/i.test(ok));
  assert.ok(paymentBanner('?pagamento=cancelado').includes('não concluído'));
  assert.equal(paymentBanner(''), '');
  assert.equal(paymentBanner('?pagamento=outro'), '');
});

test('home, sitemap e rodape publico apontam para servicos-pagos', async () => {
  const index = await readFile(new URL('./public/index.html', import.meta.url), 'utf8');
  assert.ok(index.includes('/servicos-pagos-nav.js'));
  assert.ok(index.includes('href="/servicos-pagos.html">Serviços pagos</a>'));
  const sitemap = await readFile(new URL('./public/sitemap.xml', import.meta.url), 'utf8');
  assert.ok(sitemap.includes('https://www.affinityfc.org/servicos-pagos.html'));
  const rafael = await readFile(new URL('./public/rafael-cunha.html', import.meta.url), 'utf8');
  assert.ok(rafael.includes('href="/servicos-pagos.html">Serviços pagos</a>'));
  const nav = await readFile(new URL('./public/servicos-pagos-nav.js', import.meta.url), 'utf8');
  assert.ok(nav.includes("link.href = '/servicos-pagos.html'"));
});
