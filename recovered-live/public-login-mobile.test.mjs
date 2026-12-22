import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { launchBrowser } from './test-support/browser.mjs';

// Rafael 2026-12-22 (fotos mobile): dois logins na mesma barra — botao Login
// no topo E caixa LOGIN (Cliente/Agente/Afiliado/Administrador) dentro do
// menu. Um so caminho: botao Login do topo (sempre visivel, quatro perfis no
// dropdown); caixa repetida do painel mobile oculta via site-actions.css.

test('css mantem um so login e worker serve a versao nova', async () => {
  const css = await readFile(new URL('./public/site-actions.css', import.meta.url), 'utf8');
  assert.match(css, /\.public-site-nav \.public-login-menu\{display:block!important/);
  assert.match(css, /\.public-site-nav \.public-mobile-panel>div\{display:none!important\}/);
  const worker = await readFile(new URL('./worker/current-worker.js', import.meta.url), 'utf8');
  assert.equal(worker.split('/site-actions.css?v=3').length - 1, 2);
  assert.ok(!worker.includes('/site-actions.css?v=2'));
  // Os quatro perfis continuam no bundle da home (dropdown do topo).
  const home = await readFile(new URL('./public/assets/Home-CZABXX2b.js', import.meta.url), 'utf8');
  for (const label of ['client:', 'agent:', 'affiliate:', 'admin:']) assert.ok(home.includes(label), label);
  assert.ok(home.includes('public-login-menu'));
  assert.ok(home.includes('public-mobile-panel'));
});

test('mobile: so o Login do topo aparece, painel sem caixa LOGIN e com Servicos pagos', async () => {
  const css = await readFile(new URL('./public/site-actions.css', import.meta.url), 'utf8');
  const nav = await readFile(new URL('./public/servicos-pagos-nav.js', import.meta.url), 'utf8');
  // Fixture com a mesma estrutura/classes do bundle da home (Home-*.js):
  // barra com botao Login + dropdown de 4 perfis, hamburguer e painel mobile
  // com links + caixa LOGIN repetida.
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head>
<body><nav class="public-site-nav" data-compact="true"><div class="public-nav-row">
<div class="public-nav-brand"><a href="#home">Affinity</a></div>
<div class="public-nav-links"><button>Inicio</button><button>Contato</button></div>
<div class="public-nav-actions">
<div class="public-login-menu relative hidden"><button type="button" aria-expanded="true">Login</button>
<div><p>Area segura</p><button>Cliente</button><button>Agente</button><button>Afiliado</button><button>Administrador</button></div></div>
<button class="public-mobile-toggle" aria-label="Menu" aria-expanded="true">Menu</button>
</div></div>
<div class="public-mobile-panel"><button>Inicio</button><button>Servicos</button><button>Contato</button>
<div><p>LOGIN</p><button>Cliente</button><button>Agente</button><button>Afiliado</button><button>Administrador</button></div>
</div></nav><script>${nav}</script></body></html>`;
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-paid-services-nav-mobile]');
    const state = await page.evaluate(() => {
      const visible = (el) => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
      const topLogin = document.querySelector('.public-login-menu>button');
      const dropdownProfiles = [...document.querySelectorAll('.public-login-menu>div button')].map((b) => b.textContent);
      const panelBox = document.querySelector('.public-mobile-panel>div');
      const panelLinks = [...document.querySelectorAll('.public-mobile-panel>a')].map((a) => a.getAttribute('href'));
      const loginButtonsVisible = [...document.querySelectorAll('button')].filter(
        (b) => b.textContent.trim() === 'Login' && visible(b)
      ).length;
      return {
        topLoginVisible: visible(topLogin),
        dropdownProfiles,
        panelBoxDisplay: getComputedStyle(panelBox).display,
        panelLinks,
        loginButtonsVisible,
      };
    });
    assert.equal(state.topLoginVisible, true);
    assert.deepEqual(state.dropdownProfiles, ['Cliente', 'Agente', 'Afiliado', 'Administrador']);
    assert.equal(state.panelBoxDisplay, 'none');
    assert.equal(state.loginButtonsVisible, 1);
    assert.deepEqual(state.panelLinks, ['/servicos-pagos.html']);
  } finally {
    await browser.close();
    server.close();
  }
});
