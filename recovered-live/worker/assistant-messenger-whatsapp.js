// Messenger do agente <-> WhatsApp da assistente vinculada.
//
// Decisoes tecnicas reversiveis (registradas na PR #30):
// - campo de WhatsApp opcional na ficha (vazio desliga, sem travar cadastro);
// - sessao do WhatsApp DO PORTAL do proprio agente remetente (a mesma dos
//   clientes dele; correcao de Rafael 2026-12-18 23:06 ET) — NUNCA a sessao
//   exclusiva de agentes (agent-team), que e so para falar com agentes;
// - identificacao com o NOME DO AGENTE remetente no texto que chega ao
//   WhatsApp dela ("💬 Rafael Cunha") — nunca "Portal Affinity"
//   (correcao de Rafael 2026-12-19 02:11 ET);
// - anexo e so passagem: nada duradouro no portal apos a entrega; fica apenas
//   o registro da mensagem. Audio e imagem recebidos: guardados
//   temporariamente (base64, expira em 7 dias) somente para tocar/mostrar no
//   Messenger/balao, se a ponte entregar os bytes; sem bytes, fica o registro
//   "[audio recebido no WhatsApp]"/"[Imagem]" e a busca sob demanda tenta a
//   ponte de novo quando o agente abre a conversa (Rafael, 2026-12-28:
//   imagem da assistente aparecia so como "[Imagem]" no balao).
//
// Somente assistente vinculada ativa com whatsappPhone recebe; conversa
// agente<->agente e admin nunca disparam. Nunca registrar numero/corpo em log.
import {meetingSendTransport} from './meeting-send-transport.js';
import {whatsappPolicy} from './whatsapp-modes.js';

// Assistente vinculada ativa deste agente com WhatsApp cadastrado, ou null.
export async function assistantWhatsappTarget(env,owner,peerEmail){
 try{const row=await env.DB.prepare("SELECT p.email,p.name,p.whatsappPhone FROM portalAssistants p JOIN assistantAgentAccess l ON l.assistantId=p.id WHERE lower(l.owner)=? AND lower(p.email)=? AND l.active=1 AND p.active=1 AND p.deletedAt IS NULL AND p.whatsappPhone IS NOT NULL AND p.whatsappPhone<>'' LIMIT 1").bind(String(owner).toLowerCase(),String(peerEmail||'').trim().toLowerCase()).first();return row||null;}catch(e){if(/no such (table|column)/i.test(e.message))return null;throw e;}
}

const ready=new WeakSet();
export async function assistantMessengerWhatsappSchema(env){
 if(ready.has(env.DB))return;
 await env.DB.batch([
  env.DB.prepare("CREATE TABLE IF NOT EXISTS portalMessageWhatsapp(id INTEGER PRIMARY KEY AUTOINCREMENT,messageId INTEGER,owner TEXT NOT NULL,direction TEXT NOT NULL,externalId TEXT,status TEXT NOT NULL,mediaKind TEXT,filename TEXT,audioMime TEXT,audioData TEXT,expiresAt TEXT,error TEXT,createdAt TEXT DEFAULT CURRENT_TIMESTAMP,updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(direction,externalId))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS portalMessageWhatsappMessage ON portalMessageWhatsapp(messageId)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS assistantWhatsappSync(owner TEXT PRIMARY KEY,cursor INTEGER NOT NULL DEFAULT 0,leaseUntil INTEGER NOT NULL DEFAULT 0)")
 ]);
 try{await env.DB.prepare("ALTER TABLE assistantWhatsappSync ADD COLUMN route TEXT").run();}catch(e){if(!/duplicate column/i.test(e.message))throw e;}
 // Troca de rota (agentes -> portal do agente): cursor da sessao antiga nao
 // vale na nova; zera uma vez para nao pular respostas da assistente.
 await env.DB.prepare("UPDATE assistantWhatsappSync SET cursor=0,route='agent-portal' WHERE route IS NULL OR route<>'agent-portal'").run();
 ready.add(env.DB);
}

const encoded=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
// Sessao do WhatsApp do portal do agente: o dono na ponte e o e-mail do
// proprio agente (mesma identidade de /agentes/whatsapp), sem purpose de
// agentes. Retorno e lido dessa mesma sessao.
export function assistantWhatsappSession(owner){
 return String(owner).trim().toLowerCase();
}
async function authorization(env,owner){
 const encoder=new TextEncoder();
 const policy=await whatsappPolicy(env,owner);
 if(policy.mode==='disabled')throw Object.assign(Error('WhatsApp do portal nao liberado para este agente.'),{code:'portal_whatsapp_disabled',notSent:true});
 const payload=encoded(encoder.encode(JSON.stringify({aud:'affinity-whatsapp',owner:assistantWhatsappSession(owner),mode:policy.mode,revision:policy.revision,exp:Math.floor(Date.now()/1000)+60})));
 const key=await crypto.subtle.importKey('raw',encoder.encode(env.WHATSAPP_BRIDGE_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return 'Bearer '+payload+'.'+encoded(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(payload))));
}
const bridgeFetch=env=>env.WHATSAPP_RELAY?env.WHATSAPP_RELAY.fetch.bind(env.WHATSAPP_RELAY):fetch;
export const digitsOf=value=>{const n=String(value||'').replace(/@.*$/,'').replace(/\D/g,'');return n.length===10?'1'+n:n;};

// Envia texto e/ou anexo (passagem, sem retencao) ao WhatsApp da assistente
// vinculada. Retorna {status:'sent'|'skipped'|'failed',...}; nunca lanca por
// falha de entrega (a mensagem do Messenger nao se perde).
export async function dispatchAssistantWhatsapp(env,{sender,recipient,body,messageId=null,attachment=null,requestId=null,transport=null}){
 // A ponte exige requestId em formato UUID (36 chars); prefixos como
 // "portal-" fazem o /send recusar no preflight (400) sem enfileirar.
 const rid=/^[a-f0-9-]{36}$/.test(String(requestId||'').replace(/^portal-/i,''))?String(requestId).replace(/^portal-/i,''):crypto.randomUUID();
 try{
  const target=await assistantWhatsappTarget(env,sender,recipient);
  if(!target)return{status:'skipped',reason:'sem_vinculo_ou_numero'};
  if(!env.WHATSAPP_BRIDGE_URL||!env.WHATSAPP_BRIDGE_SECRET)return{status:'failed',error:'ponte_indisponivel'};
  await assistantMessengerWhatsappSchema(env);
  const phone=digitsOf(target.whatsappPhone);
  if(!/^\d{8,15}$/.test(phone))return{status:'failed',error:'numero_invalido'};
  // Nome do agente remetente (adminAccounts.name); sem nome cadastrado,
  // deriva do e-mail — nunca "Portal Affinity".
  let senderName='';
  try{senderName=String((await env.DB.prepare('SELECT name FROM adminAccounts WHERE lower(email)=? LIMIT 1').bind(String(sender).toLowerCase()).first())?.name||'').trim();}catch(e){if(!/no such table/i.test(e.message))throw e;}
  if(!senderName)senderName=String(sender).split('@')[0].replace(/[._-]+/g,' ').trim().replace(/\b\w/g,c=>c.toUpperCase());
  senderName=senderName.replace(/[\r\n]+/g,' ').slice(0,80);
  const label='💬 '+senderName;
  const text=attachment?.voice?(body||''):label+'\n'+(body||'');
  const payload={manual:true,chat:phone+'@c.us',text,requestId:rid,...(attachment?{media:{kind:attachment.voice?'audio':(/^image\//.test(attachment.mime||'')?'image':'file'),mime:attachment.mime,filename:attachment.filename||'',data:attachment.data,voice:!!attachment.voice}}:{})};
  const send=transport||((url,options)=>meetingSendTransport(url,options));
  await send(new URL('/send',env.WHATSAPP_BRIDGE_URL),{method:'POST',fetcher:bridgeFetch(env),headers:{'content-type':'application/json',prefer:'respond-async'},authorization:()=>authorization(env,sender),body:JSON.stringify(payload)});
  await env.DB.prepare("INSERT OR IGNORE INTO portalMessageWhatsapp(messageId,owner,direction,externalId,status,mediaKind,filename) VALUES(?,?,'out',?,'sent',?,?)")
   .bind(messageId,String(sender).toLowerCase(),rid,attachment?(attachment.voice?'audio':'file'):null,attachment?.filename||null).run();
  return{status:'sent',requestId:rid};
 }catch(error){
  try{
   await assistantMessengerWhatsappSchema(env);
   await env.DB.prepare("INSERT OR IGNORE INTO portalMessageWhatsapp(messageId,owner,direction,externalId,status,error) VALUES(?,?,'out',?,'failed',?)")
    .bind(messageId,String(sender).toLowerCase(),rid,(String(error?.code||'send_failed')+(error?.status?':'+error.status:'')+':'+String(error?.message||'').replace(/\b\d{8,}\b/g,'[id]')).slice(0,200)).run();
  }catch{}
  return{status:'failed',error:String(error?.code||'send_failed')};
 }
}

async function readAssistantAudit(env,owner,cursor){
 const url=new URL('/audit',env.WHATSAPP_BRIDGE_URL);
 url.searchParams.set('cursor',String(Math.max(0,Number(cursor)||0)));
 const r=await bridgeFetch(env)(url,{headers:{authorization:await authorization(env,owner)},signal:AbortSignal.timeout(15000)});
 const data=await r.json();
 // A ponte so marca receivedIncluded na sessao exclusiva de agentes; na
 // sessao do portal do agente (rota atual) a flag nao vem, mas as recebidas
 // vem no modo full. Exigir a flag quebrava todo o retorno assistente->
 // Messenger. Modo send e barrado antes, sem avancar o cursor.
 if(!r.ok||!Array.isArray(data.messages))throw Error('audit_indisponivel');
 return data;
}

// Retorno WhatsApp -> Messenger: le a auditoria da sessao do agente e espelha
// somente mensagens de assistentes vinculadas a ELE (casamento unico de
// telefone). Dedupe por externalId; reprocessar nao duplica.
export async function syncAssistantWhatsappInbound(env,owner,{audit=null}={}){
 owner=String(owner).toLowerCase();
 if(!env.WHATSAPP_BRIDGE_URL||!env.WHATSAPP_BRIDGE_SECRET)return{inserted:0,skipped:'ponte_indisponivel'};
 // No modo send a auditoria da ponte exclui recebidas; sincronizar assim
 // avancaria o cursor por cima das respostas da assistente. Nao sincroniza.
 if(!audit&&(await whatsappPolicy(env,owner)).mode==='send')return{inserted:0,skipped:'modo_send_sem_retorno'};
 await assistantMessengerWhatsappSchema(env);
 const assistants=(await env.DB.prepare("SELECT p.email,p.name,p.whatsappPhone FROM portalAssistants p JOIN assistantAgentAccess l ON l.assistantId=p.id WHERE lower(l.owner)=? AND l.active=1 AND p.active=1 AND p.deletedAt IS NULL AND p.whatsappPhone IS NOT NULL AND p.whatsappPhone<>''").bind(owner).all()).results||[];
 if(!assistants.length)return{inserted:0,skipped:'sem_assistente_com_whatsapp'};
 await env.DB.prepare('INSERT OR IGNORE INTO assistantWhatsappSync(owner) VALUES(?)').bind(owner).run();
 const lease=Date.now()+60000;
 const claim=await env.DB.prepare('UPDATE assistantWhatsappSync SET leaseUntil=? WHERE owner=? AND leaseUntil<?').bind(lease,owner,Date.now()).run();
 if(!claim.meta?.changes)return{inserted:0,skipped:'sincronizando'};
 let inserted=0;
 try{
  let cursor=Number((await env.DB.prepare('SELECT cursor FROM assistantWhatsappSync WHERE owner=?').bind(owner).first())?.cursor||0);
  for(let page=0;page<3;page++){
   const result=await(audit?audit(owner,cursor):readAssistantAudit(env,owner,cursor));
   const messages=(result.messages||[]).slice(0,50);
   if(!messages.length)break;
   for(const message of messages){
    const next=Number(message.cursor);
    if(!Number.isSafeInteger(next)||next<=cursor)throw Error('cursor_invalido');
    cursor=next;
    if(message.direction!=='received'||!message.id)continue;
    const phone=digitsOf(message.phone);
    const matches=assistants.filter(a=>digitsOf(a.whatsappPhone)===phone);
    if(matches.length!==1)continue; // ambiguo ou desconhecido: nao entrega
    const assistant=matches[0];
    const kind=message.mediaKind||null;
    // Colunas legadas audioMime/audioData guardam a midia temporaria
    // (audio ou imagem) ate o bundle renomear; o procedimento ja publicado
    // crm.internalMessageAudio le essas colunas e devolve {mime,data}.
    let mediaData=(kind==='audio'||kind==='image')&&(message.data||message.mediaData)?String(message.data||message.mediaData):null;
    if((kind==='audio'||kind==='image')&&!mediaData&&message.mediaState==='ready'){
     // Ponte guarda os bytes e serve em /media?id=; busca para o player/img.
     // Se a ponte recusar (modo send), fica so o registro no Messenger.
     try{
      const mediaUrl=new URL('/media',env.WHATSAPP_BRIDGE_URL);
      mediaUrl.searchParams.set('id',String(message.id));
      const mr=await bridgeFetch(env)(mediaUrl,{headers:{authorization:await authorization(env,owner)},signal:AbortSignal.timeout(15000)});
      const limit=kind==='image'?8*1024*1024:16*1024*1024;
      if(mr.ok){const buf=new Uint8Array(await mr.arrayBuffer());if(buf.length&&buf.length<=limit){let bin='';for(let i=0;i<buf.length;i+=32768)bin+=String.fromCharCode(...buf.subarray(i,i+32768));mediaData=btoa(bin);}}
     }catch{}
    }
    const body=String(message.body||'').trim()||(kind==='audio'?'[áudio recebido no WhatsApp]':kind==='image'?'[Imagem]':kind?`[arquivo recebido no WhatsApp: ${message.filename||kind}]`:'[mensagem recebida no WhatsApp]');
    const marker=await env.DB.prepare("INSERT OR IGNORE INTO portalMessageWhatsapp(owner,direction,externalId,status,mediaKind,filename,audioMime,audioData,expiresAt) VALUES(?,'in',?,'received',?,?,?,?,datetime('now','+7 days'))")
     .bind(owner,String(message.id).slice(0,300),kind,message.filename||null,mediaData?(message.mime||(kind==='image'?'image/jpeg':'audio/ogg')):null,mediaData).run();
    if(!marker.meta?.changes)continue; // ja espelhada
    const saved=await env.DB.prepare("INSERT INTO portalMessages(senderEmail,recipientEmail,body,senderMode) VALUES(?,?,?,'assistant')")
     .bind(assistant.email.toLowerCase(),owner,body.slice(0,10000)).run();
    await env.DB.prepare('UPDATE portalMessageWhatsapp SET messageId=? WHERE direction=? AND externalId=?')
     .bind(Number(saved.meta.last_row_id),'in',String(message.id).slice(0,300)).run();
    inserted++;
   }
   await env.DB.prepare('UPDATE assistantWhatsappSync SET cursor=? WHERE owner=? AND leaseUntil=?').bind(cursor,owner,lease).run();
   if(messages.length<50&&!result.more)break;
  }
 }finally{
  await env.DB.prepare('UPDATE assistantWhatsappSync SET leaseUntil=0 WHERE owner=? AND leaseUntil=?').bind(owner,lease).run();
 }
 return{inserted};
}

// Midia recebida (audio/imagem) guardada temporariamente para o
// player/imagem do Messenger e do balao. Somente os dois participantes da
// conversa podem ler. Mensagem antiga espelhada sem bytes (ex.: "[Imagem]"
// antes desta correcao) busca os bytes na ponte sob demanda e guarda.
export async function assistantWhatsappMedia(env,{messageId,viewer}){
 await assistantMessengerWhatsappSchema(env);
 const row=await env.DB.prepare("SELECT w.owner,w.externalId,w.mediaKind,w.filename,w.audioMime,w.audioData,w.expiresAt,m.senderEmail,m.recipientEmail FROM portalMessageWhatsapp w JOIN portalMessages m ON m.id=w.messageId WHERE w.messageId=? AND w.direction='in'").bind(Number(messageId)).first();
 if(!row)return null;
 const who=String(viewer||'').toLowerCase();
 if(who!==row.senderEmail.toLowerCase()&&who!==row.recipientEmail.toLowerCase())return null;
 if(row.audioData&&(!row.expiresAt||row.expiresAt>new Date().toISOString().replace('T',' ').slice(0,19))){
  return{mime:row.audioMime||(row.mediaKind==='image'?'image/jpeg':'audio/ogg'),data:row.audioData,kind:row.mediaKind||null,filename:row.filename||null};
 }
 if(!['audio','image'].includes(row.mediaKind)||!row.externalId||!env.WHATSAPP_BRIDGE_URL||!env.WHATSAPP_BRIDGE_SECRET)return null;
 try{
  const mediaUrl=new URL('/media',env.WHATSAPP_BRIDGE_URL);
  mediaUrl.searchParams.set('id',String(row.externalId));
  const mr=await bridgeFetch(env)(mediaUrl,{headers:{authorization:await authorization(env,row.owner)},signal:AbortSignal.timeout(15000)});
  if(!mr.ok)return null;
  const limit=row.mediaKind==='image'?8*1024*1024:16*1024*1024;
  const buf=new Uint8Array(await mr.arrayBuffer());
  if(!buf.length||buf.length>limit)return null;
  let bin='';for(let i=0;i<buf.length;i+=32768)bin+=String.fromCharCode(...buf.subarray(i,i+32768));
  const data=btoa(bin);
  const mime=String(mr.headers?.get?.('content-type')||'').split(';')[0].trim()||row.audioMime||(row.mediaKind==='image'?'image/jpeg':'audio/ogg');
  await env.DB.prepare("UPDATE portalMessageWhatsapp SET audioMime=?,audioData=?,expiresAt=datetime('now','+7 days') WHERE messageId=? AND direction='in'").bind(mime,data,Number(messageId)).run();
  return{mime,data,kind:row.mediaKind,filename:row.filename||null};
 }catch{return null;}
}
// Nome antigo mantido: o procedimento ja publicado crm.internalMessageAudio
// chama esta funcao e devolve {mime,data} tambem para imagem.
export const assistantWhatsappAudio=assistantWhatsappMedia;
