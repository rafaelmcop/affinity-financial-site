// Area de servicos pagos (pedido Rafael 2026-12-22).
// Renderiza a lista editavel de servicos-pagos-config.js.
// - Sem servicos configurados: mostra "valor sob consulta", nenhum pagamento.
// - Com Payment Link/fatura Stripe valida: botao "Pagar com Stripe" que leva
//   ao checkout hospedado pelo Stripe (equivalente ao fluxo do sample
//   Checkout: botao -> sessao de pagamento -> retorno sucesso/cancelamento).
// - Nenhuma chave secreta no navegador; so links publicos de pagamento.
// - So hosts oficiais do Stripe sao aceitos como link de pagamento.
(function () {
  'use strict';
  var STRIPE_HOSTS = ['buy.stripe.com', 'checkout.stripe.com', 'invoice.stripe.com'];

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function validStripeLink(link) {
    if (typeof link !== 'string' || !link.trim()) return null;
    try {
      var url = new URL(link.trim());
      if (url.protocol !== 'https:') return null;
      if (STRIPE_HOSTS.indexOf(url.hostname) === -1) return null;
      return url.href;
    } catch (e) {
      return null;
    }
  }

  function serviceCard(service) {
    var name = escapeHtml(service && service.name);
    var description = escapeHtml(service && service.description);
    var priceLabel = escapeHtml((service && service.priceLabel) || 'Valor sob consulta');
    var link = validStripeLink(service && service.stripePaymentLink);
    var action = link
      ? '<a class="cta pay" href="' + escapeHtml(link) + '" rel="noopener">Pagar com Stripe</a>'
      : '<a class="cta alt" href="mailto:rafael.cunha@affinityfc.org?subject=' +
        encodeURIComponent('Serviço pago: ' + String((service && service.name) || '')) +
        '">Solicitar este serviço</a>';
    return (
      '<article class="card service">' +
      '<h3>' + name + '</h3>' +
      (description ? '<p>' + description + '</p>' : '') +
      '<p class="price">' + priceLabel + '</p>' +
      action +
      '</article>'
    );
  }

  function renderServices(services) {
    var list = Array.isArray(services)
      ? services.filter(function (s) { return s && typeof s.name === 'string' && s.name.trim(); })
      : [];
    if (!list.length) {
      return (
        '<article class="card service">' +
        '<h3>Serviços pagos em breve</h3>' +
        '<p>Estamos organizando esta área. Por enquanto, fale com a nossa equipe ' +
        'para saber quais serviços pagos estão disponíveis.</p>' +
        '<p class="price">Valor sob consulta</p>' +
        '<a class="cta alt" href="tel:+18574218325">Ligar (857) 421-8325</a>' +
        '</article>'
      );
    }
    return list.map(serviceCard).join('');
  }

  // Retorno do checkout (success/cancel configurados no Payment Link do
  // Stripe apontando para esta pagina). Nao afirma pagamento confirmado:
  // a confirmacao oficial e o recibo/e-mail do Stripe.
  function paymentBanner(search) {
    var status = null;
    try {
      status = new URLSearchParams(search || '').get('pagamento');
    } catch (e) {
      status = null;
    }
    if (status === 'sucesso') {
      return '<p class="banner ok" role="status">Obrigado! Se o pagamento foi concluído, ' +
        'você receberá o recibo do Stripe por e-mail. Qualquer dúvida, fale com a nossa equipe.</p>';
    }
    if (status === 'cancelado') {
      return '<p class="banner" role="status">Pagamento não concluído. Você pode tentar ' +
        'novamente quando quiser, ou falar com a nossa equipe.</p>';
    }
    return '';
  }

  var api = {
    escapeHtml: escapeHtml,
    validStripeLink: validStripeLink,
    renderServices: renderServices,
    paymentBanner: paymentBanner
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.AffinityPaidServices = api;
  }
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    window.AffinityPaidServices = api;
    var start = function () {
      var banner = document.getElementById('pagamento-status');
      if (banner) banner.innerHTML = paymentBanner(window.location.search);
      var target = document.getElementById('servicos-pagos-lista');
      if (target) target.innerHTML = renderServices(window.AFFINITY_PAID_SERVICES);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start);
    } else {
      start();
    }
  }
})();
