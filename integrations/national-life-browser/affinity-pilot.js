(() => {
  // The extension owns the job and a stable authenticated writer tab. Navigating
  // the visible portal cannot tear down the job or its save requests.
  if(document.documentElement.hasAttribute('data-portal-audit'))return;
  let portalOwner='';
  if(location.pathname.startsWith('/agentes/')&&!new URLSearchParams(location.search).has('background')){
    let checking=false,next=0;
    async function checkBackground(){
      if(checking||document.hidden||Date.now()<next)return;
      checking=true;next=Date.now()+60000;
      try{
        const response=await fetch('/api/agent/nlg-pilot?background=1',{credentials:'same-origin',cache:'no-store'});
        if(!response.ok)return;
        const state=await response.json();
        portalOwner=state.owner||'';
        if(!state.allowed||!state.due)return;
        const result=await chrome.runtime.sendMessage({type:'nlg-background-start',owner:state.owner});
        if(result?.error){const notice={id:'national-life-sync',message:result.error,href:'/agentes/apps#national-life',label:'Verificar National Life'};if(window.affinityNotify)window.affinityNotify(notice);else(window.affinityNotificationQueue||=[]).push(notice);}
      }catch{}finally{checking=false;}
    }
    void checkBackground();setInterval(()=>void checkBackground(),60000);
    window.addEventListener('pageshow',()=>void checkBackground());
  }
  const card = document.getElementById('nlg-pilot');
  if (!card || card.hidden) return;
  const start = card.querySelector('#nlg-pilot-start');
  const progress = card.querySelector('#nlg-pilot-progress');
  const details = card.querySelector('#nlg-pilot-issues');
  if(!start||!progress||!details)return;
  const list = details.querySelector('ul');
  let rendered = 0;
  async function refresh() {
    try {
      const job = await chrome.runtime.sendMessage({type:'nlg-progress',owner:portalOwner});
      if (!job) return;
      start.disabled = job.running;
      progress.textContent = job.message;
      if (rendered === job.issues.length) return;
      rendered = job.issues.length;
      details.hidden = !rendered;
      list.replaceChildren(...job.issues.map(text => {
        const item = document.createElement('li');
        item.textContent = text;
        return item;
      }));
    } catch {
      delete start.dataset.connectorReady;
      start.disabled = false;
      progress.textContent = 'Recarregue a página depois de atualizar a extensão.';
    }
  }

  start.addEventListener('click', async () => {
    if(start.dataset.connectorReady!=='true')return;
    start.disabled = true;
    progress.textContent = 'Iniciando conferência…';
    try {
      const identity=await fetch('/api/agent/nlg-pilot?background=1',{credentials:'same-origin',cache:'no-store'});
      const current=identity.ok?await identity.json():null;
      if(!current?.allowed||!current.owner)throw Error('National Life não está liberada para esta conta.');
      portalOwner=current.owner;
      const response = await chrome.runtime.sendMessage({type:'nlg-start',owner:portalOwner});
      if (!response?.ok) throw Error(response?.error || 'Não foi possível iniciar.');
      await refresh();
    } catch (error) {
      start.disabled = false;
      progress.textContent = error.message;
    }
  });
  chrome.runtime.sendMessage({type:'nlg-ready'}).then(ready=>{
    if(!ready?.ok)throw Error('A extensão não respondeu.');
    start.dataset.connectorReady='true';
    start.disabled=false;
    progress.textContent='Extensão '+ready.version+' pronta.';
    setInterval(refresh, 1200);
    void refresh();
  }).catch(()=>{
    progress.textContent='A extensão não respondeu. Recarregue o conector e esta página.';
  });
})();
