// GA4 da Affinity Financial Consulting (conta "Affinity Financial Consulting",
// propriedade "Rafael Moreno Cunha", stream affinityfc.org).
// Measurement ID padrão: G-KMXEG8YX5T (não é segredo). Pode ser sobrescrito
// pela variável de build VITE_GA_MEASUREMENT_ID; defina-a vazia/nula apenas
// se quiser desligar em um ambiente específico via código.
// Nota: a CSP do Worker precisa permitir https://www.googletagmanager.com em
// script-src (headers Content-Security-Policy e -Report-Only) e
// https://www.google-analytics.com / https://region1.google-analytics.com em
// connect-src do Report-Only para o GA4 funcionar sem violações em produção.

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const DEFAULT_MEASUREMENT_ID = "G-KMXEG8YX5T";
const measurementId =
  (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() ||
  DEFAULT_MEASUREMENT_ID;

function track(eventName: string, params: Record<string, unknown>) {
  if (!measurementId || typeof window.gtag !== "function") return;
  window.gtag("event", eventName, params);
}

export function initAnalytics() {
  if (!measurementId || typeof window === "undefined") return;
  if (window.gtag) return;

  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag("js", new Date());
  window.gtag("config", measurementId);

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);

  // Eventos de CTA: cliques em WhatsApp e Calendly em qualquer página pública.
  document.addEventListener("click", event => {
    const anchor = (event.target as HTMLElement | null)?.closest?.("a");
    const href = anchor?.getAttribute("href") ?? "";
    if (/wa\.me|api\.whatsapp\.com|whatsapp\.com\/send/i.test(href)) {
      track("click_whatsapp", { link_url: href, page_path: window.location.pathname });
    } else if (/calendly\.com/i.test(href)) {
      track("click_calendly", { link_url: href, page_path: window.location.pathname });
    }
  });
}
