(()=>{let pending=false;
async function send(message){return await chrome.runtime.sendMessage(message);}
window.addEventListener('message',async event=>{
 if(event.source!==window||!['https://www.affinityfc.org','https://portal.affinityfc.org'].includes(event.origin)||event.origin!==location.origin||event.data?.type!=='affinity-five-rings-request'||typeof event.data.id!=='string'||!['open','collect','ping','backgroundStart','backgroundFinish','backgroundStatus'].includes(event.data.action)||pending&&event.data.action==='collect')return;
 const collecting=event.data.action==='collect';if(collecting)pending=true;const id=event.data.id;
 try{
  let result;
  if(event.data.action==='collect'){
   result=await send({action:'collectStart',portalEmail:event.data.portalEmail,manualConfirmed:event.data.manualConfirmed===true});
   if(result?.ok){const jobId=result.jobId,deadline=Date.now()+300000;do{await new Promise(resolve=>setTimeout(resolve,1500));result=await send({action:'collectStatus',jobId});if(result?.progress)window.postMessage({type:'affinity-five-rings-progress',id,progress:result.progress},location.origin);}while(result?.processing&&Date.now()<deadline);if(result?.processing)result={ok:false,error:'A leitura demorou demais. Tente novamente.'};}
  }else result=await send({action:event.data.action,owner:event.data.owner,error:event.data.error,requested:event.data.requested===true,manualConfirmed:event.data.manualConfirmed===true});
  window.postMessage({type:'affinity-five-rings-response',id,result},location.origin);
 }catch{window.postMessage({type:'affinity-five-rings-response',id,result:{ok:false,error:'O navegador interrompeu a leitura. Recarregue a Affinity e tente novamente.'}},location.origin);}
 finally{if(collecting)pending=false;}
});})();
