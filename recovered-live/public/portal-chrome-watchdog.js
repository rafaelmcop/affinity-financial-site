(() => {
  // Garante o "chrome" do portal (menu, balão de mensagens, IA e sino) mesmo
  // quando os scripts falham na rede do celular ou quando a navegação é SPA
  // a partir do login (sem novo documento, a injeção do worker não roda).
  if (window.top !== window || window.affinityChromeWatchdog) return;
  window.affinityChromeWatchdog = true;
  const VERSION = "20261225-v835";
  const attempts = new Map();
  const loading = new Set();
  function eligible() {
    const path = location.pathname.replace(/\/$/, "") || "/";
    if (path.startsWith("/admin")) return null;
    if (["/agentes/login", "/agentes/registrar", "/assistentes/login"].includes(path)) return null;
    if (path.startsWith("/assistentes/")) return "assistant";
    if (path.startsWith("/agentes/") || path.startsWith("/agent-") ||
        (path === "/candidaturas.html" && new URLSearchParams(location.search).get("portal") === "agent")) return "agent";
    return null;
  }
  function load(src) {
    if (loading.has(src)) return;
    const count = attempts.get(src) || 0;
    if (count >= 12) return;
    attempts.set(src, count + 1);
    loading.add(src);
    const script = document.createElement("script");
    script.src = src + "?v=" + VERSION + "&r=" + count;
    script.defer = true;
    script.onload = () => loading.delete(src);
    script.onerror = () => { loading.delete(src); script.remove(); };
    document.head.appendChild(script);
  }
  const CHROME = "[data-affinity-messenger],.agent-menu-toggle,.agent-unified-side,.agent-account-menu,.agent-menu-backdrop,#portal-notifications,#portal-ai-toolbar";
  function setChromeVisible(visible) {
    document.querySelectorAll(CHROME).forEach(el => {
      if (visible) {
        if (el.dataset.affinityChromeHidden) { el.style.removeProperty("display"); delete el.dataset.affinityChromeHidden; }
      } else if (!el.dataset.affinityChromeHidden) {
        el.dataset.affinityChromeHidden = "1";
        el.style.setProperty("display", "none", "important");
      }
    });
  }
  function check() {
    const kind = eligible();
    if (!document.body) return;
    // Navegacao SPA do portal para pagina publica (home/landing): o chrome do
    // portal (avatar, menu, balao, sino) nao pode ficar sobre a landing.
    if (!kind) { setChromeVisible(false); return; }
    setChromeVisible(true);
    if (kind === "agent" && !document.querySelector(".agent-menu-toggle")) load("/agent-unified-menu.js");
    const balloon = document.querySelector("[data-affinity-messenger] .im-launch");
    if (!balloon) load("/internal-messenger.js");
    else {
      const root = balloon.closest("[data-affinity-messenger]");
      if (root && root.hidden) root.hidden = false;
      if (balloon.hidden) balloon.hidden = false;
    }
    if (kind === "agent" && !document.getElementById("portal-ai-toolbar")) load("/portal-ai.js");
    if (kind === "agent" && !document.getElementById("portal-notifications")) load("/portal-notifications.js");
  }
  // Atualizacao forcada: se o servidor publicou versao nova do portal,
  // recarrega uma unica vez pra ninguem ficar preso em codigo antigo
  // (cache do Safari / navegacao interna sem recarregar).
  async function checkVersion() {
    try {
      const res = await fetch("/portal-version.json", { cache: "no-store" });
      if (!res.ok) return;
      const server = (await res.json())?.version;
      if (!server) return;
      // Compara com a versao DESTA casca (nao com a ultima vista): quem esta
      // preso em codigo antigo recarrega uma vez, com fura-cache na URL.
      if (server === "v835") { localStorage.setItem("affinityPortalVersion", server); return; }
      if (sessionStorage.getItem("affinityPortalReloadedFor") === server) return;
      sessionStorage.setItem("affinityPortalReloadedFor", server);
      localStorage.setItem("affinityPortalVersion", server);
      const u = new URL(location.href);
      u.searchParams.set("portalv", server);
      location.replace(u.toString());
    } catch {}
  }
  checkVersion();
  setInterval(checkVersion, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkVersion(); });
  check();
  setInterval(check, 1500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  window.addEventListener("pageshow", e => { check(); if (e.persisted) checkVersion(); });
  window.addEventListener("popstate", () => setTimeout(check, 300));
})();
