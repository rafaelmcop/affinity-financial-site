(() => {
  // Garante o "chrome" do portal (menu, balão de mensagens, IA e sino) mesmo
  // quando os scripts falham na rede do celular ou quando a navegação é SPA
  // a partir do login (sem novo documento, a injeção do worker não roda).
  if (window.top !== window || window.affinityChromeWatchdog) return;
  window.affinityChromeWatchdog = true;
  const VERSION = "20261220-watchdog";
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
  function check() {
    const kind = eligible();
    if (!kind || !document.body) return;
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
  check();
  setInterval(check, 1500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  window.addEventListener("pageshow", check);
  window.addEventListener("popstate", () => setTimeout(check, 300));
})();
