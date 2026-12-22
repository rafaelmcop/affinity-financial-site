// Link "Servicos pagos" na navegacao publica da home (pedido Rafael
// 2026-12-22), no mesmo padrao do career-nav.js: insere ao lado do contato,
// sem tocar no bundle da home nem no portal.
(() => {
  const labels = { pt: 'Serviços pagos', en: 'Paid services', es: 'Servicios pagos' };
  function language() {
    const value = localStorage.getItem('affinity-language');
    return value === 'en' || value === 'es' ? value : 'pt';
  }
  function install() {
    const contacts = [...document.querySelectorAll('nav a[href="#contact"],nav button')].filter(
      (element) =>
        element.getAttribute('href') === '#contact' ||
        ['Contato', 'Contact', 'Contacto'].includes(element.textContent.trim())
    );
    contacts.forEach((contact) => {
      const anchor = contact.nextElementSibling?.matches('[data-career-nav]')
        ? contact.nextElementSibling
        : contact;
      if (anchor.nextElementSibling?.matches('[data-paid-services-nav]')) return;
      const link = document.createElement('a');
      link.href = '/servicos-pagos.html';
      link.dataset.paidServicesNav = 'true';
      link.textContent = labels[language()];
      link.className = contact.className;
      anchor.insertAdjacentElement('afterend', link);
    });
    document.querySelectorAll('[data-paid-services-nav]').forEach((link) => {
      const label = labels[language()];
      if (link.textContent !== label) link.textContent = label;
    });
    // Painel do menu mobile: os links da barra ficam ocultos no compacto,
    // entao o mesmo link entra no painel (uma vez), no estilo dos itens dele.
    document.querySelectorAll('.public-mobile-panel').forEach((panel) => {
      if (panel.querySelector('[data-paid-services-nav-mobile]')) return;
      const item = panel.querySelector('button');
      const link = document.createElement('a');
      link.href = '/servicos-pagos.html';
      link.dataset.paidServicesNavMobile = 'true';
      link.textContent = labels[language()];
      link.className = item ? item.className : '';
      link.style.display = 'block';
      link.style.textDecoration = 'none';
      panel.appendChild(link);
    });
    document.querySelectorAll('[data-paid-services-nav-mobile]').forEach((link) => {
      const label = labels[language()];
      if (link.textContent !== label) link.textContent = label;
    });
  }
  install();
  const observer = new MutationObserver(install);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('storage', () =>
    document.querySelectorAll('[data-paid-services-nav]').forEach((link) => {
      const label = labels[language()];
      if (link.textContent !== label) link.textContent = label;
    })
  );
})();
