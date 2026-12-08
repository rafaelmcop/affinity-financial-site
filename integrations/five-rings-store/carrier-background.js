// Jobs pertencem à extensão. A aba do portal é usada apenas para requisições
// autenticadas; não abrimos outra tela de Integrações nem exportamos cookies.
const carrierTasks = new Map();
const carrierWait = ms => new Promise(resolve => setTimeout(resolve, ms));
function carrierKey(origin, owner, incognito) { return origin+'|'+Boolean(incognito)+'|'+owner; }
async function carrierPortalTab(task) {
 const valid = tab => {try{return tab&&new URL(tab.url).origin===task.origin&&Boolean(tab.incognito)===Boolean(task.incognito);}catch{return false;}};
 const original=await chrome.tabs.get(task.portalTab).catch(()=>null);
 if(valid(original))return original;
 const tabs=await chrome.tabs.query({url:task.origin+'/*'});
 const tab=tabs.find(tab=>valid(tab)&&tab.windowId===task.windowId);
 if(!tab)throw Error('Mantenha uma aba do portal Affinity aberta para concluir a sincronização.');
 return tab;
}
async function carrierRequest(task,path,body) {
 if(!['/api/agent/onboarding/status','/api/trpc/agent.getFiveRingsConnection?input=%7B%22json%22%3A%7B%7D%7D','/api/trpc/agent.syncFiveRings','/api/agent/nlg-pilot?fresh=1','/api/agent/nlg-pilot'].includes(path))throw Error('Destino de sincronização inválido.');
 for(let attempt=0;attempt<4;attempt++){
  try{
   const tab=await carrierPortalTab(task);
   const result=await chrome.scripting.executeScript({target:{tabId:tab.id},args:[task.origin,task.owner,path,body],func:async(origin,owner,path,body)=>{
    if(location.origin!==origin)return {error:'A aba mudou de endereço.'};
    try{
     const identity=await fetch('/api/agent/onboarding/status',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)});
     if(!identity.ok)return {error:'Entre novamente no portal Affinity.'};
     const account=await identity.json();
     if(String(account.email||'').toLowerCase()!==owner)return {error:'A conta mudou durante a sincronização.'};
     const response=await fetch(path,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(25000),...(body?{method:'POST',headers:{'content-type':'application/json','x-affinity-sync-owner':owner},body:JSON.stringify(body)}:{})});
     const data=await response.json();
     if(!response.ok||data?.error)return {error:data?.error?.json?.message||data?.error||'O portal recusou a sincronização.'};
     return {data};
    }catch{return {interrupted:true};}
   }});
   const reply=result[0]?.result;
   if(reply?.error)throw Object.assign(Error(reply.error),{stop:true});
   if(reply&&!reply.interrupted&&Object.hasOwn(reply,'data'))return reply.data;
  }catch(error){if(error.stop||attempt===3)throw error;}
  await carrierWait(500*(attempt+1));
 }
 throw Error('A página mudou durante a sincronização. Mantenha o portal aberto e tente novamente.');
}
async function carrierPortalNlgRequest(tab,origin,record,owner){
 if(!owner)throw Error('Não foi possível confirmar o agente desta sincronização.');
 return carrierRequest({portalTab:tab.id,windowId:tab.windowId,incognito:Boolean(tab.incognito),origin,owner},record?'/api/agent/nlg-pilot':'/api/agent/nlg-pilot?fresh=1',record||null);
}
async function startFiveRingsCarrierTask(message,sender,origin){
 const owner=String(message.owner||'').trim().toLowerCase();
 if(owner.length>254||!/^\S+@\S+\.\S+$/.test(owner))throw Error('Entre novamente no portal.');
 const key=carrierKey(origin,owner,sender.tab.incognito),existing=carrierTasks.get(key);
 if(existing&&(existing.running||!message.requested&&Date.now()-existing.finished<900000))return {ok:true,processing:existing.running,error:existing.error||''};
 const task={owner,origin,portalTab:sender.tab.id,windowId:sender.tab.windowId,incognito:Boolean(sender.tab.incognito),running:true,started:Date.now(),finished:0,error:'',message:'Conferindo a sessão Five Rings…',summary:null};
 carrierTasks.set(key,task);
 const keepAlive=setInterval(()=>void chrome.runtime.getPlatformInfo().catch(()=>{}),20000);
 task.done=runFiveRingsCarrierTask(task,message).catch(error=>{task.error=error.message||'Não foi possível concluir o Five Rings.';task.message=task.error;}).finally(()=>{clearInterval(keepAlive);task.running=false;task.finished=Date.now();});
 return {ok:true,processing:true};
}
async function runFiveRingsCarrierTask(task,message){
 const connection=(await carrierRequest(task,'/api/trpc/agent.getFiveRingsConnection?input=%7B%22json%22%3A%7B%7D%7D')).result?.data?.json;
 if(!connection?.portalEmail)throw Error('Confirme a conta Five Rings em Integrações antes de sincronizar.');
 const readerJob={tab:task.portalTab,windowId:task.windowId,incognito:task.incognito,started:Date.now(),progress:null};task.reader=readerJob;
 let capture;
 for(let attempt=0;attempt<2;attempt++){
  capture=await collectSnapshot({portalEmail:connection.portalEmail,manualConfirmed:message.manualConfirmed===true},readerJob);
  if(capture?.ok)break;
  if(attempt||Date.now()-task.started>240000||!/etapas concluídas podem ser retomadas por até 10 minutos/i.test(capture?.error||''))throw Error(capture?.error||'A leitura Five Rings não foi concluída.');
  await carrierWait(1500);
 }
 if(!capture?.snapshot)throw Error('A leitura Five Rings não retornou os registros completos.');
 task.message='Salvando clientes, apólices, agentes e créditos do Five Rings…';
 while(Date.now()-task.started<480000){
  const response=await carrierRequest(task,'/api/trpc/agent.syncFiveRings',{json:{portalEntry:true,browserSnapshot:capture.snapshot}}),progress=response.result?.data?.json;
  if(progress?.success){task.summary={importedPolicies:Number(progress.importedPolicies||0),updatedPolicies:Number(progress.updatedPolicies||0),agentsSynced:Number(progress.agentsSynced||0),warning:String(progress.warning||'')};task.message='Sincronização Five Rings concluída.';return;}
  if(!progress?.processing)throw Error('O portal não confirmou a sincronização Five Rings.');
  if(progress.retryAfter)await carrierWait(Math.min(30000,Math.max(0,Number(progress.retryAfter)||0)*1000));
 }
 throw Error('A sincronização excedeu o tempo previsto. Os dados salvos foram preservados.');
}
async function fiveRingsCarrierStatus(message,sender,origin){
 const owner=String(message.owner||'').trim().toLowerCase();
 const task=carrierTasks.get(carrierKey(origin,owner,sender.tab.incognito));
 if(!task)return {ok:true,running:false,found:false};
 await carrierRequest({...task,portalTab:sender.tab.id,windowId:sender.tab.windowId},'/api/agent/onboarding/status');
 return {ok:true,found:true,running:task.running,error:task.error,message:task.message,progress:task.reader?.progress||null,summary:task.summary};
}
