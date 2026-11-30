(async()=>{const kind=location.pathname.startsWith('/afiliados/')?'affiliate':'agent';let access={features:[]};try{const key=kind==='agent'?'affinityAgentAccessPromise':'affinityAffiliateAccessPromise';access=await(window[key]||=fetch('/api/'+kind+'/access',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():{features:[]}));}catch{}const allowed=new Set(access.features||[]);
 const {pageFeature:feature}=await import('/portal-access-rules.js?v=1');
 function apply(){document.querySelectorAll('[data-access-feature]').forEach(el=>{if(!el.dataset.accessFeature.split(',').some(f=>allowed.has(f)))el.style.setProperty('display','none','important');});document.querySelectorAll('button').forEach(b=>{const text=b.textContent.trim(),f=text==='Leads do WhatsApp'?'whatsapp_leads':text==='WhatsApp e prioridades'?null:text==='Indicar lead'?'referrals':text==='Abrir chat'||text==='Mensagens'?'messages':null;if(f&&!allowed.has(f))b.style.setProperty('display','none','important');});document.querySelectorAll('a[href]').forEach(a=>{const url=new URL(a.getAttribute('href'),location.href);if(url.origin!==location.origin)return;if(access.whatsappMode==='send'&&url.pathname==='/agentes/whatsapp'&&a.textContent!=='WhatsApp · Envios')a.textContent='WhatsApp · Envios';const f=feature(url.pathname,url.searchParams);if(f&&!allowed.has(f))a.style.setProperty('display','none','important');});document.querySelectorAll('.agent-unified-nav details').forEach(d=>{if([...d.querySelectorAll('a')].every(a=>a.style.display==='none'))d.style.setProperty('display','none','important');});
  // Connection panels remain in settings only when that integration is released.
  const ids={'five-rings':'five_rings','five-rings-onboarding':'five_rings','national-life':'national_life','whatsapp':'whatsapp'};for(const [id,f] of Object.entries(ids)){const el=document.getElementById(id);if(el&&!allowed.has(f))el.style.setProperty('display','none','important');}
 }
 apply();document.documentElement.setAttribute('data-feature-access-ready','');let updateScheduled=false;
 const scheduleUpdate=()=>{
   if(updateScheduled)return;
   updateScheduled=true;
   requestAnimationFrame(()=>{updateScheduled=false;apply();});
 };
 new MutationObserver(scheduleUpdate).observe(document.body,{childList:true,subtree:true});document.addEventListener('affinity-agent-menu-ready',apply);
})();
