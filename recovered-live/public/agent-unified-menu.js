(() => {
  if(document.getElementById("agent-unified-menu-style"))return;
  const path = location.pathname.replace(/\/$/, "") || "/", query = new URLSearchParams(location.search);
  if (path.startsWith("/admin/") || (path === "/candidaturas.html" && query.get("portal") !== "agent")) return;
  if(!path.startsWith("/agentes/")&&!path.startsWith("/agent-")&&!(path==="/candidaturas.html"&&query.get("portal")==="agent"))return;
  if(["/agentes/login","/agentes/registrar"].includes(path))return;
  if(!document.querySelector('link[href^="/agent-theme.css"]')){const theme=document.createElement('link');theme.rel='stylesheet';theme.href='/agent-theme.css?v=11';document.head.append(theme);}
  if(!document.querySelector('link[href^="/portal-mobile.css"]')){const mobile=document.createElement('link');mobile.rel='stylesheet';mobile.href='/portal-mobile.css?v=2';document.head.append(mobile);const behavior=document.createElement('script');behavior.src='/portal-mobile.js?v=1';behavior.defer=true;document.head.append(behavior);}
  if(!document.querySelector('script[src^="/portal-device.js"]')){const device=document.createElement('script');device.src='/portal-device.js?v=1';device.defer=true;document.head.append(device);}
  const contrast=document.createElement('link');contrast.rel='stylesheet';contrast.href='/agent-number-contrast.css?v=1';document.head.appendChild(contrast);
  const fiveDialog=document.createElement('script');fiveDialog.src='/five-rings-connect-dialog.js?v=5';fiveDialog.defer=true;document.head.append(fiveDialog);
  const five=document.createElement('script');five.src='/five-rings-onboarding.js?v=5';five.defer=true;document.head.appendChild(five);
  const setup=document.createElement('script');setup.src='/staff-setup-check.js?v=20261114-apps';setup.defer=true;document.head.appendChild(setup);
  const assistantSettings=document.createElement('script');assistantSettings.src='/assistant-settings-link.js?v=2';assistantSettings.defer=true;document.head.appendChild(assistantSettings);
  const matches = (...items) => items.some(item => path === item || path.startsWith(`${item}/`));
  const trpc = async (name, args = {}) => {
    const input = encodeURIComponent(JSON.stringify({ json: args }));
    const response = await fetch(`/api/trpc/${name}?input=${input}`, { credentials: "include", cache: "no-store" }), payload = await response.json();
    if (!response.ok || payload?.error) throw new Error(payload?.error?.json?.message || "Não foi possível carregar");
    return payload?.result?.data?.json;
  };
  const logoutToHome = async () => {
    try { await fetch("/api/auth.logout", { method: "POST", credentials: "include" }); } catch {}
    for (const key of ["agentSession", "agentUser", "agentToken"]) localStorage.removeItem(key);
    location.href = "/";
  };
  let side = document.querySelector("aside.side");
  if (!side) { side = document.createElement("aside"); side.className = "side"; document.body.prepend(side); }
  document.body.classList.add("agent-unified-layout"); side.classList.add("agent-unified-side");
  const active = value => value ? ' class="active"' : "";
  side.innerHTML = `<div class="agent-menu-head"><button class="agent-brand-button" type="button" title="Sair e voltar ao site principal"><div class="agent-brand"><img class="agent-company-logo" src="/site-brand/image/logo" alt="Affinity Financial Consulting" width="208" height="68" decoding="async"></div><small>Portal do Agente</small></button><a class="agent-mobile-whatsapp" href="/agentes/whatsapp" aria-label="Abrir WhatsApp">WhatsApp<span class="agent-menu-badge" id="unified-whatsapp-badge-mobile" hidden></span></a><button class="agent-menu-toggle" type="button" aria-label="Abrir menu">☰</button></div><nav class="agent-unified-nav" data-managed-navigation="true" aria-busy="true"></nav>`;
  const companyLogo=side.querySelector('.agent-company-logo');
  const fitCompanyLogo=async()=>{try{if(!window.affinityFitLogo){await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/brand-logo.js?v=1';script.onload=resolve;script.onerror=reject;document.head.append(script);});}const fitted=await window.affinityFitLogo('/site-brand/image/logo');if(fitted)companyLogo.src=fitted;}catch{}finally{companyLogo.dataset.ready='true';}};void fitCompanyLogo();
  const navigationReady=import('/portal-navigation-render.js?v=7').then(module=>module.configureAgentNavigation(side.querySelector('nav'))).catch(()=>{});
  const account = document.createElement("div"); account.className = "agent-account-menu";
  account.innerHTML = `<button class="agent-account-trigger" type="button" aria-label="Abrir menu da conta"><span id="agent-account-initials" aria-hidden="true"></span><img id="agent-account-photo" alt="Foto do agente" hidden></button><div class="agent-account-popover" hidden><div class="agent-account-name" id="agent-account-name">Agente</div><a href="/agentes/empresa">Perfil profissional</a><a href="/agentes/apps">Integrações</a><a href="/agentes/assistentes">Assistente pessoal</a><button type="button" id="agent-account-logout">Sair</button></div>`;
  document.body.appendChild(account);
  const style = document.createElement("style"); style.id = "agent-unified-menu-style";
  style.textContent = `.agent-unified-side{background:#fff!important;border-right:1px solid #cbd7e1!important;color:#172b3a!important;padding:22px 16px!important;z-index:100!important;overflow-y:auto!important}.agent-menu-head{display:flex;align-items:flex-start;justify-content:space-between;padding:2px 8px 22px;border-bottom:1px solid #cbd7e1}.agent-brand-button{border:0!important;background:transparent!important;padding:0!important;text-align:left!important;cursor:pointer}.agent-brand{color:#654600;font-size:21px;font-weight:900}.agent-menu-head small{display:block;color:#9ca3af;margin-top:7px}.agent-mobile-whatsapp{display:none!important;align-items:center;gap:7px;color:#172b3a!important;background:#e7f6ec!important;border:1px solid #25d366!important;text-decoration:none!important;padding:8px 11px!important;border-radius:99px!important;font:800 13px Lato,Arial,sans-serif!important;margin-left:auto;margin-right:8px}.agent-menu-toggle{display:none!important;background:transparent!important;border:1px solid #516078!important;color:#172b3a!important;padding:7px 10px!important;border-radius:8px!important}.agent-unified-nav{display:grid!important;grid-template-columns:1fr!important;gap:6px!important;margin-top:18px!important}.agent-unified-nav a,.agent-unified-nav summary{display:flex!important;align-items:center!important;justify-content:space-between!important;width:100%!important;color:#172b3a!important;background:transparent!important;border:0!important;text-decoration:none!important;padding:11px 13px!important;border-radius:10px!important;font:700 14px Lato,Arial,sans-serif!important;cursor:pointer!important;text-align:left!important}.agent-unified-nav a:hover,.agent-unified-nav summary:hover{background:#eaf0f5!important}.agent-unified-nav a.active{background:#dfb934!important;color:#050505!important;font-weight:900!important}.agent-unified-nav summary{list-style:none!important}.agent-unified-nav summary::-webkit-details-marker{display:none}.agent-unified-nav details[open]>summary>span:last-child{transform:rotate(90deg)}.agent-sub{display:grid;gap:4px;margin:3px 0 4px 13px;padding-left:10px;border-left:1px solid #6a5826}.agent-sub a{font-size:13px!important;padding:9px 11px!important}.agent-menu-badge[hidden]{display:none!important}.agent-menu-badge{min-width:21px;padding:2px 6px;border-radius:99px;background:#ffb000;color:#000;font-size:11px}.agent-account-menu{position:fixed;right:18px;top:16px;z-index:180;font-family:Lato,Arial,sans-serif}.agent-account-trigger{display:flex;width:48px;height:48px;align-items:center;justify-content:center;overflow:hidden;border:2px solid #dfb934;border-radius:50%;background:#fff;color:#654600;font-weight:900;cursor:pointer;box-shadow:0 8px 24px #10223818}.agent-account-trigger img{width:100%;height:100%;object-fit:cover}.agent-account-popover{position:absolute;right:0;top:56px;width:250px;padding:8px;border:1px solid #cbd7e1;border-radius:14px;background:#fff;box-shadow:0 18px 48px #10223818}.agent-account-popover a,.agent-account-popover button{display:block;width:100%;padding:11px 12px;border:0;border-radius:9px;background:transparent;color:#172b3a;text-align:left;text-decoration:none;cursor:pointer}.agent-account-popover a:hover,.agent-account-popover button:hover{background:#eaf0f5}.agent-account-popover button{color:#9f1239}.agent-account-name{padding:12px;color:#654600;font-weight:900;border-bottom:1px solid #cbd7e1}@media(min-width:900px){.agent-unified-side{position:fixed!important;inset:0 auto 0 0!important;width:260px!important;display:block!important}.agent-unified-layout>.main,.agent-unified-layout>main{margin-left:260px!important}.agent-unified-layout .layout{padding-left:260px!important}.agent-unified-layout .layout>.main,.agent-unified-layout .layout>main{margin-left:auto!important}}@media(max-width:899px){.agent-mobile-whatsapp{display:inline-flex!important}.agent-unified-side{display:block!important;position:relative!important;inset:auto!important;width:100%!important;height:auto!important;padding:14px 72px 14px 16px!important}.agent-menu-head{padding:0!important;border:0!important;align-items:center}.agent-menu-head small{display:none}.agent-menu-toggle{display:block!important}.agent-unified-nav{display:none!important}.agent-unified-side.menu-open .agent-unified-nav{display:grid!important}.agent-account-menu{top:9px;right:12px}.agent-unified-layout>.main,.agent-unified-layout>main{margin-left:0!important}.agent-unified-layout .layout{padding-left:0!important}.agent-unified-layout .layout>.main,.agent-unified-layout .layout>main{margin-left:auto!important}.agent-unified-layout .mobile-head{display:none!important}}`;
  style.textContent+=`[data-agent-legacy-menu]{display:none!important}.agent-unified-layout>.app>.portal,.agent-unified-layout>nav{display:none!important}@media(min-width:900px){.agent-unified-side{width:256px!important}.agent-unified-layout>.main,.agent-unified-layout>main{margin-left:256px!important}.agent-unified-layout>.app{grid-template-columns:330px minmax(0,1fr)!important;margin-left:256px!important;width:calc(100% - 256px)!important}.agent-unified-layout>.app>.chat{margin-left:0!important}}@media(max-width:899px){.agent-unified-layout>.app{grid-template-columns:330px minmax(0,1fr)!important;height:calc(100dvh - 64px)!important}.agent-unified-layout>.app>.chat{margin-left:0!important}}@media(max-width:680px){.agent-unified-layout>.app{grid-template-columns:1fr!important}}`;
  style.textContent += `.agent-account-menu button.agent-account-trigger{position:relative!important;padding:0!important;min-width:48px!important;max-width:48px!important;min-height:48px!important;max-height:48px!important;box-sizing:border-box!important;flex-shrink:0!important}.agent-account-trigger #agent-account-photo{position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:cover!important;object-position:center!important;border-radius:50%!important;margin:0!important;padding:0!important}.agent-account-trigger #agent-account-photo[hidden],.agent-account-trigger #agent-account-initials[hidden]{display:none!important}`;
  style.textContent+=`html body .agent-unified-side{font-family:system-ui,sans-serif!important}html body .agent-unified-side .agent-unified-nav :is(a,summary){font-family:system-ui,sans-serif!important}html body .agent-unified-side .agent-menu-head small{font-family:system-ui,sans-serif!important}html body .agent-unified-side .agent-menu-head{padding-left:0!important;padding-right:0!important}html body .agent-unified-side .agent-brand-button{display:block!important;width:208px!important;max-width:100%!important;flex:0 0 208px!important;min-width:0!important;box-sizing:border-box!important}html body .agent-unified-side .agent-brand{width:208px!important;max-width:100%!important;font-size:0!important;line-height:0!important}html body .agent-unified-side .agent-brand::before{display:none!important}html body .agent-unified-side .agent-company-logo{display:block!important;visibility:hidden;width:208px!important;max-width:100%!important;height:68px!important;object-fit:contain!important;object-position:left center!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;filter:none!important}html body .agent-unified-side .agent-company-logo[data-ready=true]{visibility:visible}@media(max-width:899px){html body .agent-unified-side .agent-brand-button{width:180px!important;flex-basis:180px!important}html body .agent-unified-side .agent-brand{width:180px!important}html body .agent-unified-side .agent-company-logo{width:180px!important;height:48px!important}}`;
  document.head.appendChild(style);document.dispatchEvent(new Event('affinity-agent-menu-ready'));
  const menuToggle=side.querySelector('.agent-menu-toggle'),menuNav=side.querySelector('.agent-unified-nav');
  menuNav.id='agent-mobile-navigation';menuToggle.setAttribute('aria-controls',menuNav.id);menuToggle.setAttribute('aria-expanded','false');
  const backdrop=document.createElement('button');backdrop.type='button';backdrop.className='agent-menu-backdrop';backdrop.tabIndex=-1;backdrop.setAttribute('aria-label','Fechar menu');side.append(backdrop);
  function setMobileMenu(open){side.classList.toggle('menu-open',open);document.documentElement.classList.toggle('portal-menu-open',open);menuToggle.setAttribute('aria-expanded',String(open));menuToggle.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');}
  menuToggle.addEventListener('click',()=>setMobileMenu(!side.classList.contains('menu-open')));
  backdrop.addEventListener('click',()=>{setMobileMenu(false);menuToggle.focus();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&side.classList.contains('menu-open')){setMobileMenu(false);menuToggle.focus();}});
  menuNav.addEventListener('click',event=>{if(event.target.closest('a'))setMobileMenu(false);});
  matchMedia('(min-width:900px)').addEventListener('change',event=>{if(event.matches)setMobileMenu(false);});
  side.querySelector(".agent-brand-button")?.addEventListener("click", logoutToHome);
  const trigger = account.querySelector(".agent-account-trigger"), popover = account.querySelector(".agent-account-popover");
  const identityRequest = trpc("auth.me");
  identityRequest.then(user => {
    if (user?.accountType !== "both") return;
    const link = document.createElement("a");
    link.href = "/admin/dashboard";
    link.textContent = "Painel administrativo";
    link.addEventListener("click", () => localStorage.setItem("adminSession", JSON.stringify(user)));
    popover.insertBefore(link, account.querySelector("#agent-account-logout"));
  }).catch(() => {});
  trigger.addEventListener("click", () => { popover.hidden = !popover.hidden; });
  account.querySelector("#agent-account-logout").addEventListener("click", logoutToHome);
  document.addEventListener("click", event => { if (!account.contains(event.target)) popover.hidden = true; });
  const initials = document.getElementById("agent-account-initials"), photo = document.getElementById("agent-account-photo");
  const showName = name => {
    const parts = String(name || "").trim().split(/\s+/u).filter(Boolean);
    if (!parts.length) return;
    document.getElementById("agent-account-name").textContent = name;
    initials.textContent = [parts[0], ...(parts.length > 1 ? [parts.at(-1)] : [])].map(p => Array.from(p)[0]).join("").toLocaleUpperCase();
    trigger.setAttribute("aria-label", `Abrir menu da conta de ${name}`);
  };
  photo.addEventListener("load", () => { photo.hidden = false; initials.hidden = true; });
  photo.addEventListener("error", () => { photo.hidden = true; initials.hidden = false; });
  const profileRequest = trpc("agent.getProfile");
  Promise.allSettled([profileRequest, identityRequest]).then(([profileResult, identityResult]) => {
    const profile = profileResult.status === "fulfilled" ? profileResult.value || {} : {};
    const user = identityResult.status === "fulfilled" ? identityResult.value || {} : {};
    showName(profile.name || user.name);
    if (profile.photoUrl) photo.src = profile.photoUrl;
  });
  navigationReady.then(()=>trpc("agent.pendingCounts", { menuOnly: true })).then(counts => {
    counts = counts || {};
    for (const [id, value] of [["unified-reviews-badge", counts.pendingReviews], ["unified-applications-badge", counts.incompleteProfiles]]) { const badge = document.getElementById(id), count = Number(value || 0); if (badge && count > 0) { badge.textContent = count > 99 ? "99+" : String(count); badge.hidden = false; } }
  }).catch(() => {});
  navigationReady.then(()=>import('/menu-communication-counts.js?v=2')).then(module=>module.startMenuCommunicationCounts()).catch(()=>{});
  if (!document.querySelector("[data-affinity-messenger],script[data-agent-messenger]")) { const messenger = document.createElement("script"); messenger.src = "/agent-messenger.js?v=20260903-5"; messenger.defer = true; messenger.dataset.agentMessenger = "true"; document.head.appendChild(messenger); }
})();
