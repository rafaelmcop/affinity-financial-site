const affinityOrigins=new Set(['https://www.affinityfc.org','https://portal.affinityfc.org']);
const privateContext=Boolean(chrome.extension?.inIncognitoContext);
const tabWindow=windowId=>Number.isInteger(windowId)?{windowId}:{};
const base='https://portal.fiveringsfinancial.com';
// Read the parameters used by the portal's own loaded DataTables. No credentials
// or arbitrary page code are exported or evaluated.
async function loadedTab(tabId){await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{chrome.tabs.onUpdated.removeListener(listener);reject(Error('A página Five Rings demorou para abrir.'));},25000);function listener(id,info){if(id===tabId&&info.status==='complete'){clearTimeout(timer);chrome.tabs.onUpdated.removeListener(listener);resolve();}}chrome.tabs.onUpdated.addListener(listener);chrome.tabs.get(tabId).then(t=>{if(t.status==='complete'){clearTimeout(timer);chrome.tabs.onUpdated.removeListener(listener);resolve();}}).catch(error=>{clearTimeout(timer);chrome.tabs.onUpdated.removeListener(listener);reject(error);});});}
async function nativeTableQueryOnce(type,tab){
 await chrome.tabs.update(tab.id,{url:base+'/account/'+type});
 {
  await loadedTab(tab.id);
  const results=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',args:[type],func:async(type)=>{
   const limit=Date.now()+15000;
   while(Date.now()<limit){
    if(location.origin!=='https://portal.fiveringsfinancial.com'||location.pathname!=='/account/'+type)return {error:'A página de '+type+' pediu autenticação ou mudou de endereço.'};
    const jq=window.jQuery,settings=jq?.fn?.dataTable?.settings||window.DataTable?.settings;
    for(const table of Array.from(settings||[])){
     const raw=typeof table.ajax==='string'?table.ajax:table.ajax?.url||table.sAjaxSource;
     if(!raw)continue;
     const url=new URL(raw,location.href);
     if(url.origin!==location.origin||url.pathname!=='/account/'+type+'/data')continue;
     const data=table.oAjaxData;
     if(!data?.columns?.length)continue;
     const query=new URLSearchParams();
     data.columns.forEach((c,i)=>{
      for(const key of ['data','name','searchable','orderable']){
       const value=c[key]??'';if(['string','number','boolean'].includes(typeof value))query.set(`columns[${i}][${key}]`,String(value));
      }
      query.set(`columns[${i}][search][value]`,'');query.set(`columns[${i}][search][regex]`,'false');
     });
     (data.order||[]).forEach((o,i)=>{if(Number.isInteger(Number(o.column))&&['asc','desc'].includes(o.dir)){query.set(`order[${i}][column]`,String(o.column));query.set(`order[${i}][dir]`,o.dir);}});
     if(type==='agents'){
      // Preserve only native status filters, including Five Rings' status_id.
      // Keep their actual bracket path rather than guessing a vendor query shape.
      const statusKey=key=>/^(status|status_id|active|is_active|agent_status)$/i.test(key);
      const scalar=value=>value!==null&&value!==undefined&&/^(active|inactive|all|true|false|[0-9]{1,2}|)$/i.test(String(value));
      function filters(value,path='',depth=0){if(!value||typeof value!=='object'||depth>3)return;for(const[k,v]of Object.entries(value)){const next=path?path+'['+k+']':k;if(statusKey(k)&&scalar(v))query.set(next,String(v));else if(/^(filter|filters|extra|params|where)$/i.test(k))filters(v,next,depth+1);else if(/(?:^|\[)(status|status_id|active|is_active|agent_status)\]?$/.test(k)&&scalar(v))query.set(next,String(v));}}
      filters(data);for(const [k,v]of url.searchParams)if(/(?:^|\[)(status|status_id|active|is_active|agent_status)\]?$/.test(k)&&scalar(v)&&!query.has(k))query.set(k,v);
     }
     return {query:query.toString()};
    }
    await new Promise(resolve=>setTimeout(resolve,200));
   }
   return {error:'Não foi possível identificar a consulta da tabela de '+type+'. Confira se a lista abre normalmente no Five Rings.'};
  }});
  const result=results[0]?.result;if(!result?.query)throw Error(result?.error||'Tabela de '+type+' indisponível.');return result.query;
 }
}
async function nativeTableQuery(type,tab){try{return await nativeTableQueryOnce(type,tab);}catch(error){if(!/back.?forward cache|message channel|receiving end|port.*closed/i.test(error.message||''))throw error;return await nativeTableQueryOnce(type,tab);}}
const jobs=new Map(),backgroundTasks=new Map(),activeReaders=new Map();let memoryCheckpoint=null;
async function checkpoint(owner,value){
 const key='affinity-five-rings-checkpoint:'+(privateContext?'incognito':'regular');
 if(value!==undefined){memoryCheckpoint=value;try{if(chrome.storage?.session){if(value)await chrome.storage.session.set({[key]:value});else await chrome.storage.session.remove(key);}}catch{}return;}
 let saved=memoryCheckpoint;try{if(chrome.storage?.session)saved=(await chrome.storage.session.get(key))[key]||saved;}catch{}
 if(saved?.owner===owner&&Date.now()-saved.capturedAt>=0&&Date.now()-saved.capturedAt<600000)return saved;
 await checkpoint(owner,null);return null;
}
async function collectSnapshot(message,job){
 const tabs=(await chrome.tabs.query({url:base+'/*'})).filter(tab=>Boolean(tab.incognito)===Boolean(job.incognito));
 if(tabs.length>1)throw Error('Deixe apenas uma aba Five Rings aberta, na conta correta.');
 const reader=tabs[0]||await chrome.tabs.create({url:base+'/account/dashboard',active:false,...tabWindow(job.windowId)});
 activeReaders.set(reader.id,job);
 const original=tabs[0]?.url?(()=>{const u=new URL(tabs[0].url);return /^\/account\/(?:dashboard|clients|policies|agents)(?:\/[0-9a-f-]+)?$/.test(u.pathname)?base+u.pathname:base+'/account/dashboard';})():null;
 try{
  const queries={};for(const type of ['clients','policies'])queries[type]=await nativeTableQuery(type,reader);
  try{queries.agents=await nativeTableQuery('agents',reader);}catch{queries.agents=null;}await chrome.tabs.update(reader.id,{url:base+'/account/dashboard'});await loadedTab(reader.id);
  const owner=String(message.portalEmail||'').trim().toLowerCase(),resume=await checkpoint(owner);
  const request={action:'collect',portalEmail:message.portalEmail,manualConfirmed:message.manualConfirmed===true,agentRoster:true,queries,resume};
  async function collect(){const result=await chrome.tabs.sendMessage(reader.id,request);if(result?.checkpoint&&result.checkpoint.owner===owner&&JSON.stringify(result.checkpoint).length<3000000)await checkpoint(owner,result.checkpoint);else{await checkpoint(owner,null);if(result?.checkpoint)result.error='A leitura foi interrompida e excedeu o limite do progresso temporário. Os dados já salvos no portal foram preservados. Tente novamente.';}if(result)delete result.checkpoint;return result;}
  try{return await collect();}
  catch(error){
   if(!/back.?forward cache|message channel|receiving end|port.*closed/i.test(error.message||''))throw error;
   await loadedTab(reader.id);
   return await collect();
  }
 }finally{activeReaders.delete(reader.id);if(!original)await chrome.tabs.remove(reader.id).catch(()=>{});else {const current=await chrome.tabs.get(reader.id).catch(()=>null);if(current&&['/account/clients','/account/policies','/account/agents','/account/dashboard'].includes(new URL(current.url).pathname))await chrome.tabs.update(reader.id,{url:original}).catch(()=>{});}}
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message.action==='readProgress'){const job=activeReaders.get(sender.tab?.id);if(!job||!sender.tab?.url?.startsWith(base+'/')||!['dashboard','clients','policies','details','agents'].includes(message.progress?.stage))return;job.progress={stage:message.progress.stage,processed:Math.max(0,Math.min(20000,Number(message.progress.processed)||0)),total:Math.max(0,Math.min(20000,Number(message.progress.total)||0))};reply({ok:true});return;}
 let origin;try{origin=new URL(sender.tab?.url).origin;}catch{return;}
 if(!affinityOrigins.has(origin)||Boolean(sender.tab.incognito)!==privateContext||!['open','collectStart','collectStatus','ping','backgroundStart','backgroundFinish','backgroundStatus'].includes(message.action))return;
 (async()=>{
  for(const [id,job]of jobs)if(Date.now()-job.started>600000)jobs.delete(id);
  if(message.action==='ping')return {ok:true,version:chrome.runtime.getManifest().version,backgroundOwned:typeof startFiveRingsCarrierTask==='function'};
  if(message.action==='backgroundStatus'){if(typeof fiveRingsCarrierStatus!=='function')throw Error('Atualize o conector para acompanhar o progresso.');return await fiveRingsCarrierStatus(message,sender,origin);}
  if(message.action==='backgroundFinish'){
   const task=[...backgroundTasks.values()].find(t=>t.tab===sender.tab.id);
   if(!task)throw Error('Tarefa não encontrada.');
   task.finished=Date.now();task.error=typeof message.error==='string'?message.error.slice(0,500):'';
   await chrome.tabs.remove(task.tab).catch(()=>{});return {ok:true};
  }
  if(message.action==='backgroundStart'){
   if(typeof startFiveRingsCarrierTask==='function')return await startFiveRingsCarrierTask(message,sender,origin);
   const owner=String(message.owner||'').trim().toLowerCase(),taskKey=origin+'|'+owner;if(!owner)throw Error('Entre novamente no portal.');
   const existing=backgroundTasks.get(taskKey);
   if(existing&&!existing.finished){const current=await chrome.tabs.get(existing.tab).catch(()=>null);if(!current||!(current.url&&new URL(current.url).origin===origin&&new URL(current.url).pathname==='/agent-five-rings-sync.html'&&Boolean(current.incognito)===privateContext)||Date.now()-existing.started>480000){existing.finished=Date.now();existing.error='A leitura foi interrompida. Verifique sua conexão Five Rings.';if(current)await chrome.tabs.remove(existing.tab).catch(()=>{});}}
   if(existing&&(!existing.finished||!message.requested&&Date.now()-(existing.finished||existing.started)<(/etapas concluídas|retomar/i.test(existing.error||'')?60000:900000)))return {ok:true,processing:!existing.finished,error:existing.error||''};
   const task={started:Date.now(),finished:0,error:'',tab:null};backgroundTasks.set(taskKey,task);
   try{const tab=await chrome.tabs.create({url:origin+'/agent-five-rings-sync.html?background=1'+(message.requested?'&requested=1':'')+(message.manualConfirmed?'&confirmed=1':''),active:false,...tabWindow(sender.tab.windowId)});task.tab=tab.id;}catch(error){backgroundTasks.delete(taskKey);throw error;}
   return {ok:true,processing:true};
  }
  if(message.action==='open'){const tabs=(await chrome.tabs.query({url:base+'/*'})).filter(tab=>Boolean(tab.incognito)===privateContext);if(tabs.length>1)throw Error('Mantenha apenas uma aba Five Rings aberta neste modo de navegação.');if(tabs.length===1)await chrome.tabs.update(tabs[0].id,{active:true});else await chrome.tabs.create({url:base+'/account/dashboard',...tabWindow(sender.tab.windowId)});return {ok:true};}
  if(message.action==='collectStart'){
   if([...jobs.values()].some(j=>!j.result))throw Error('Uma leitura já está em andamento. Aguarde antes de tentar novamente.');
   const id=crypto.randomUUID(),job={tab:sender.tab.id,document:sender.documentId,incognito:privateContext,windowId:sender.tab.windowId,started:Date.now(),result:null};jobs.set(id,job);
   collectSnapshot(message,job).then(result=>job.result=result&&typeof result.ok==='boolean'?result:{ok:false,error:'O canal de leitura não respondeu. Recarregue o Five Rings e tente novamente.'}).catch(error=>job.result={ok:false,error:error.message||'Leitura interrompida. Tente novamente.'});
   return {ok:true,jobId:id};
  }
  const job=jobs.get(message.jobId);
  if(!job||job.tab!==sender.tab.id||job.document!==sender.documentId)throw Error('A leitura foi interrompida pelo navegador. Recarregue a Affinity e tente novamente.');
  if(!job.result)return {ok:true,processing:true,progress:job.progress};
  jobs.delete(message.jobId);return job.result;
 })().then(reply).catch(error=>reply({ok:false,error:error.message||'Abra o Five Rings neste navegador e tente novamente.'}));return true;
});
