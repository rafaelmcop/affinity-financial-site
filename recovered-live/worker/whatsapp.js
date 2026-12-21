import {contactBridge} from './affiliate-whatsapp.js';
import {referralRoute} from './whatsapp-referrals.js';
import {sendOnlyWhatsAppPage} from './whatsapp-send-only-page.js';
import {whatsappPolicy,whatsappActionAllowed} from './whatsapp-modes.js';
import {whatsappContacts} from './whatsapp-contact-names.js';
const json=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'no-store'}});
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
export async function whatsappRoute(request,env,auth){
  const url=new URL(request.url),page=['/agentes/whatsapp','/agent-whatsapp.html'].includes(url.pathname);
  if(!page&&!url.pathname.startsWith('/api/agent/whatsapp/'))return null;
  try{
    const email=await auth.email(request,env);
    if(!email)return page?Response.redirect(new URL('/agentes/login',url),302):json({error:'Entre novamente no portal.'},401);
    const {account}=await auth.access(email,env);
    if(!account||!Number(account.isActive)||account.status!=='approved'||!['agent','both'].includes(account.accountType))return json({error:'Acesso restrito ao agente.'},403);
    const policy=await whatsappPolicy(env,email);if(page&&policy.mode==='send')return new Response(sendOnlyWhatsAppPage(),{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}});if(policy.mode==='disabled')return json({error:'WhatsApp não liberado.'},403);if(page)return env.ASSETS.fetch(new Request(new URL('/agent-whatsapp.html',url),request));
    const action=url.pathname.split('/').at(-1),method=request.method;if(!whatsappActionAllowed(policy.mode,action))return json({error:'O Admin liberou somente envios.',code:'WHATSAPP_SEND_ONLY'},403);
    if(action==='referrals')return referralRoute(request,env,email,{bridge:contactBridge,encrypt:auth.encrypt,decrypt:auth.decrypt});
    if(action==='contacts'&&method==='GET'){
      return json(await whatsappContacts(env,email,auth.contactScopes));
    }
    if(action==='contact'&&method==='GET'){
      const id=Number(url.searchParams.get('clientId'));
      if(!Number.isInteger(id)||id<=0)return json({error:'Cliente inválido.'},400);
      const c=await env.DB.prepare('SELECT id,name,phone,whatsapp FROM crmClients WHERE id=? AND lower(assignedAdminEmail)=?').bind(id,email.toLowerCase()).first();
      if(!c)return json({error:'Cliente não encontrado.'},404);
      return json({id:c.id,name:c.name,phone:c.phone||c.whatsapp||''});
    }
    if(!(['status','chats','messages','media','group-contacts','send-status'].includes(action)&&method==='GET')&&!(['connect','disconnect','send','delete-message','restore-messages'].includes(action)&&method==='POST'))return json({error:'Ação inválida.'},405);
    if(method==='POST'&&(request.headers.get('origin')!==url.origin||!request.headers.get('content-type')?.startsWith('application/json')))return json({error:'Solicitação inválida.'},403);
    if(!env.WHATSAPP_BRIDGE_URL||!env.WHATSAPP_BRIDGE_SECRET)return json({state:'setup_required',error:'A conexão de teste ainda precisa ser ativada pelo administrador.'},503);
    const base=new URL(env.WHATSAPP_BRIDGE_URL);
    if(base.protocol!=='https:'&&!(['localhost','127.0.0.1'].includes(base.hostname)&&url.hostname==='127.0.0.1'))return json({error:'Configuração da conexão inválida.'},503);
    let body;
    if(method==='POST'){
      const reader=request.body?.getReader(),parts=[];let size=0;
      if(reader)while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>11500000){await reader.cancel();return json({error:'Mensagem ou arquivo muito grande.'},413);}parts.push(value);}
      body=await new Blob(parts).text();try{const parsed=JSON.parse(body||'{}');if(action==='send'&&parsed&&typeof parsed==='object'){if(parsed.automation!==true&&parsed.meetingReminder!==true)parsed.manual=true;if(typeof parsed.chat==='string')parsed.chat=parsed.chat.trim();const m=parsed.media;if(m&&typeof m==='object'){const base=String(m.mime||'').toLowerCase().split(';')[0].trim();const aliases={'audio/x-m4a':'audio/mp4','audio/m4a':'audio/mp4','audio/mp3':'audio/mpeg','audio/x-mpeg':'audio/mpeg','audio/opus':'audio/ogg','audio/x-wav':'audio/wav','audio/wave':'audio/wav','audio/3gpp':'audio/mp4','audio/amr':'audio/ogg','audio/x-webm':'audio/webm','image/jpg':'image/jpeg','image/x-png':'image/png'};m.mime=aliases[base]||base;const ext=String(m.filename||'').toLowerCase().match(/\.(ogg|opus|webm|mp3|m4a|mp4|wav|jpe?g|png|webp|gif|pdf|xlsx|xls)$/)?.[1];if(!['image','audio','video','file'].includes(m.kind))m.kind=m.mime.startsWith('image/')?'image':m.mime.startsWith('audio/')?'audio':m.mime.startsWith('video/')?'video':'file';if(m.kind==='audio'&&!/^audio\/(ogg|webm|mpeg|mp4|wav)$/.test(m.mime))m.mime={ogg:'audio/ogg',opus:'audio/ogg',webm:'audio/webm',mp3:'audio/mpeg',m4a:'audio/mp4',mp4:'audio/mp4',wav:'audio/wav'}[ext]||'audio/webm';if(typeof m.data==='string')m.data=m.data.replace(/^data:[^,]*,/,'').replace(/\s+/g,'');if(!m.filename)m.filename='arquivo'+(ext?'.'+ext:m.kind==='audio'?'.webm':m.kind==='image'?'.jpg':'');}body=JSON.stringify(parsed);}}catch{return json({error:'Solicitação inválida.'},400);}
    }
    const encoder=new TextEncoder(),payload=encode(encoder.encode(JSON.stringify({aud:'affinity-whatsapp',owner:email.toLowerCase(),mode:policy.mode,revision:policy.revision,exp:Math.floor(Date.now()/1000)+60})));
    const key=await crypto.subtle.importKey('raw',encoder.encode(env.WHATSAPP_BRIDGE_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const signature=encode(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(payload))));
    const target=new URL('/'+action,base);if(action==='group-contacts')target.searchParams.set('group',url.searchParams.get('group')||'');if(action==='messages')target.searchParams.set('chat',url.searchParams.get('chat')||'');if(action==='media')target.searchParams.set('id',url.searchParams.get('id')||'');
    if(action==='send-status'){const id=url.searchParams.get('requestId')||'';if(!/^[a-f0-9-]{36}$/.test(id))return json({error:'Identificador inválido.'},400);target.searchParams.set('requestId',id);}
    const upstreamHeaders={authorization:'Bearer '+payload+'.'+signature,'content-type':'application/json'};if(action==='media'&&request.headers.get('range'))upstreamHeaders.range=request.headers.get('range');
    if(action==='send'&&request.headers.get('prefer')==='respond-async')upstreamHeaders.prefer='respond-async';
    const response=await (env.WHATSAPP_RELAY?env.WHATSAPP_RELAY.fetch.bind(env.WHATSAPP_RELAY):fetch)(target,{method,headers:upstreamHeaders,...(method==='POST'?{body:body||'{}'}:{}),redirect:'manual',signal:AbortSignal.timeout(action==='group-contacts'?120000:['send','media'].includes(action)?60000:20000)});
    if(action==='media'&&response.ok){const headers={'content-type':response.headers.get('content-type')||'application/octet-stream','content-disposition':response.headers.get('content-disposition')||'inline','cache-control':'private, max-age=3600','x-content-type-options':'nosniff'};for(const name of ['accept-ranges','content-range','content-length'])if(response.headers.get(name))headers[name]=response.headers.get(name);return new Response(response.body,{status:response.status,headers});}
    if(!response.headers.get('content-type')?.includes('application/json')){console.error('whatsapp_bridge_non_json',JSON.stringify({action,status:response.status,type:response.headers.get('content-type')||'',length:response.headers.get('content-length')||''}));return json({error:'O serviço de WhatsApp não respondeu corretamente.'},502);}
    return new Response(response.body,{status:response.status,headers:{'content-type':'application/json','cache-control':'no-store'}});
  }catch(error){console.error('whatsapp_proxy_failure',JSON.stringify({name:error?.name||'Error',reason:String(error?.message||'').replace(/https?:\/\/\S+/g,'[url]').replace(/\b\d{8,}\b/g,'[id]').slice(0,200)}));return json({error:'Não foi possível acessar o WhatsApp agora. Tente novamente.'},503);}
}
