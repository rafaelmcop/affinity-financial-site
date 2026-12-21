import {sharedContactBody} from './shared-contact-body.mjs';
import {policySchema,sessionPolicy,acceptPolicy,canReadConversations,bridgeActionAllowed} from './session-policy.mjs';
import {reserveAutomation} from './automation-quota.mjs';
import {retentionSchema,acknowledgeArchive,pruneMessages} from './message-retention.mjs';
import {installMediaIdentityCompatibility} from './media-identity-compat.mjs';
import {recordSendFailure,sendFailureText,sendFailureHint} from './send-failure.mjs';
import {directorySnapshot,directorySchema} from './directory-snapshot.mjs';
import {stopProfileBrowser} from './browser-process.mjs';
import {sessionRecovery} from './session-recovery.mjs';
import {visibilitySchema,hideMessage,restoreMessages} from './message-visibility.mjs';
import {auditMessages} from './audit.mjs';
import {sendAllowed} from './send-permission.mjs';
import {pruneMedia,mediaExpired} from './media-retention.mjs';
import {chatDirectory,groupContacts,groupId,allContacts} from './directory.mjs';
import {contactImportJob} from './contact-import-job.mjs';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {mkdirSync,existsSync,renameSync,writeFileSync,statSync,createReadStream} from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import whatsapp from 'whatsapp-web.js';
import QRCode from 'qrcode';
import {verifyTicketClaims,teamReplyReadScope,teamSessionOwner} from './auth.mjs';
import {sendText,sendMedia,sendErrorCode} from './send.mjs';
import {normalizeMessage,serializedKey} from './message.mjs';
import {teamMessageMetadata} from './team-message-metadata.mjs';
import {mediaUpsert} from './media-record.mjs';
import {installKeyCompatibility} from './compat.mjs';
import {closeClient} from './close-client.mjs';
import {downloadMedia} from './download.mjs';
import {initializeContacts,rememberContact,contactIds,listContacts} from './contacts.mjs';

const {Client,LocalAuth}=whatsapp;
const bridgeVersion='2026-12-20-envio-manual-audio-1';
const secret=process.env.WHATSAPP_BRIDGE_SECRET||'';
if(secret.length<32)throw Error('Configure WHATSAPP_BRIDGE_SECRET com pelo menos 32 caracteres.');
const dataDir=path.resolve(process.env.WHATSAPP_DATA_DIR||'data');
mkdirSync(dataDir,{recursive:true,mode:0o700});
process.umask(0o077);
const db=new DatabaseSync(path.join(dataDir,'history.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS messages(owner TEXT NOT NULL,id TEXT NOT NULL,chat TEXT NOT NULL,body TEXT NOT NULL,direction TEXT NOT NULL,stamp INTEGER NOT NULL,ack INTEGER DEFAULT 0,mediaKey TEXT,mime TEXT,filename TEXT,mediaKind TEXT,mediaSize INTEGER,mediaState TEXT,PRIMARY KEY(owner,id));
CREATE INDEX IF NOT EXISTS message_chat ON messages(owner,chat,stamp);
CREATE TABLE IF NOT EXISTS session_owners(owner TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS sends(owner TEXT NOT NULL,requestId TEXT NOT NULL,state TEXT NOT NULL,messageId TEXT,PRIMARY KEY(owner,requestId));`);
visibilitySchema(db);retentionSchema(db);policySchema(db);
for(const column of ['errorCode TEXT','failureStage TEXT','errorHint TEXT'])try{db.exec('ALTER TABLE sends ADD COLUMN '+column);}catch{}
const sessions=new Map();
for(const [column,type] of [['mediaKey','TEXT'],['mime','TEXT'],['filename','TEXT'],['mediaKind','TEXT'],['mediaSize','INTEGER'],['mediaState','TEXT']])try{db.exec(`ALTER TABLE messages ADD COLUMN ${column} ${type}`);}catch{}
const mediaDir=path.join(dataDir,'media');mkdirSync(mediaDir,{recursive:true,mode:0o700});
initializeContacts(db);directorySchema(db);
const cleanupMedia=()=>{try{const result=pruneMedia(db,mediaDir);const texts=pruneMessages(db);if(texts.removed)console.log(JSON.stringify({event:'whatsapp_message_retention',at:new Date().toISOString(),...texts}));if(result.removed)console.log(JSON.stringify({event:'whatsapp_media_retention',...result}));}catch{console.error('whatsapp_media_retention_failed');}};
cleanupMedia();const mediaCleanup=setInterval(cleanupMedia,60000);mediaCleanup.unref();
const maxSessions=Number(process.env.WHATSAPP_MAX_SESSIONS||1);
const maxMediaBytes=Math.min(128000000,Math.max(8000000,Number(process.env.WHATSAPP_MAX_MEDIA_BYTES)||64000000));
const safeChat=value=>groupId(value)||/^\d{8,20}@c\.us$/.test(value)||/^\d{8,20}@lid$/.test(value);
const mediaKind=mime=>mime?.startsWith('image/')?'image':mime?.startsWith('audio/')?'audio':mime?.startsWith('video/')?'video':mime==='application/pdf'?'document':['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel'].includes(mime)?'spreadsheet':'file';
const mediaFilename=(filename,mime)=>filename||'arquivo'+({'audio/ogg':'.ogg','audio/mpeg':'.mp3','audio/mp4':'.m4a','audio/wav':'.wav','image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','image/gif':'.gif','video/mp4':'.mp4','video/webm':'.webm','application/pdf':'.pdf'}[String(mime||'').split(';')[0]]||'');
const mediaKey=(owner,id)=>createHash('sha256').update(owner+'\0'+id).digest('hex');
async function save(owner,m,providedMedia=null,portalSend=false){
  if(!portalSend&&teamSessionOwner(owner)&&sessionPolicy(db,owner).mode==='send'){const metadata=teamMessageMetadata(owner,m,'send',Math.floor(Date.now()/1000),3);if(metadata)db.prepare(mediaUpsert).run(...metadata);return;}

  if(!portalSend&&!canReadConversations(db,owner))return;
  normalizeMessage(m);
  const chat=m.fromMe?m.to:m.from;
  if(mediaExpired(m.timestamp)&&!db.prepare('SELECT 1 FROM messageRetentionProtected WHERE owner=? AND id=?').get(owner,String(m.id?._serialized||'')))return;
  if(!safeChat(chat)||!m.id?._serialized){console.error(JSON.stringify({event:'whatsapp_message_shape',keys:Object.keys(m||{}),idKeys:Object.keys(m?.id||{}),rawKeys:Object.keys(m?._data||{}),hasChat:safeChat(chat),hasId:!!m?.id?._serialized}));return;}
  let key=null,mime=String(providedMedia?.mimetype||m?._data?.mimetype||m?.mimetype||'').slice(0,100)||null,filename=String(providedMedia?.filename||m?._data?.filename||m?.filename||'').slice(0,240)||null,kind=m.hasMedia||providedMedia||mime?mediaKind(mime):null,size=Number(m?._data?.size)||null,state=m.hasMedia||providedMedia?'unavailable':null;
  const previous=db.prepare('SELECT mediaKey,mime,filename,mediaKind,mediaSize,mediaState FROM messages WHERE owner=? AND id=?').get(owner,m.id._serialized);
  if((m.hasMedia||providedMedia||previous?.mediaState)&&mediaExpired(m.timestamp)){state='expired';key=null;mime=previous?.mime||mime;filename=previous?.filename||filename;kind=previous?.mediaKind||kind;}
  else if(previous?.mediaKey){({mediaKey:key,mime,filename,mediaKind:kind,mediaSize:size,mediaState:state}=previous);state=state||'ready';}
  else if(m.hasMedia||providedMedia){
    try{
      const media=providedMedia||await downloadMedia(m);
      mime=String(media?.mimetype||mime||'application/octet-stream').slice(0,100);filename=String(media?.filename||filename||'').slice(0,240)||null;kind=mediaKind(mime);
      if(media?.data&&media.data.length<=Math.ceil(maxMediaBytes*4/3)+4){
        const bytes=Buffer.from(media.data,'base64');
        size=bytes.length;if(bytes.length<=maxMediaBytes){key=mediaKey(owner,m.id._serialized);writeFileSync(path.join(mediaDir,key),bytes,{mode:0o600});state='ready';}else state='too_large';
      }else if(media?.data){size=Math.floor(media.data.length*3/4);state='too_large';}
    }catch(error){state='download_failed';console.error(JSON.stringify({event:'whatsapp_media_download_failed',name:error?.name,reason:String(error?.message||'').replace(/https?:\/\/\S+/g,'[url]').replace(/\b\d{8,}\b/g,'[id]').slice(0,400)}));}
  }
  const label=kind==='image'?'Imagem':kind==='audio'?'Áudio':kind==='video'?'Vídeo':filename?'Arquivo: '+filename:'Anexo',fallback=m.hasMedia?'['+label+(state==='too_large'?' maior que o limite de armazenamento':state==='download_failed'?' não pôde ser baixado':state!=='ready'?' não disponível':'')+']':'';
  db.prepare(mediaUpsert).run(owner,m.id._serialized,chat,sharedContactBody(m,fallback),m.fromMe?'sent':'received',Number(m.timestamp)||Math.floor(Date.now()/1000),Number(m.ack)||0,key,mime,filename,kind,size,state);
}
const affiliateOwner=owner=>/^affiliate-\d+@affinity-whatsapp\.invalid$/.test(owner);
const connecting=new Map();
function connect(owner){if(connecting.has(owner))return connecting.get(owner);const pending=connectSession(owner).finally(()=>connecting.delete(owner));connecting.set(owner,pending);return pending;}
async function connectSession(owner){
  if(sessionPolicy(db,owner).mode==='disabled')throw Error('WhatsApp não liberado pelo Admin.');
  if(['error','disconnected','auth_failure'].includes(sessions.get(owner)?.state)){
    const old=sessions.get(owner);
    if(!old.closing)old.closing=closeClient(old.client).then(()=>{if(sessions.get(owner)===old)sessions.delete(owner);}).finally(()=>{old.closing=null;});
    await old.closing;
  }
  if(sessions.has(owner))return sessions.get(owner);
  if(sessions.size>=maxSessions)throw Error('O limite de sessões de teste foi atingido.');
  const key=createHash('sha256').update(owner).digest('hex');
  await stopProfileBrowser(path.join(dataDir,'sessions','session-'+key),process.env.CHROME_PATH);
  if(sessions.size>=maxSessions)throw Error('O limite de sessões foi atingido.');
  const client=new Client({authStrategy:new LocalAuth({clientId:key,dataPath:path.join(dataDir,'sessions')}),puppeteer:{headless:true,timeout:90000,protocolTimeout:120000,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})},qrMaxRetries:5,authTimeoutMs:60000,webVersionCache:{type:'local',path:path.join(dataDir,'cache')}});
  const s={client,startedAt:Date.now(),lastSeen:Date.now(),state:'connecting',qr:null,qrAt:0,number:null,busy:false,lastSend:0,refreshes:new Map()};sessions.set(owner,s);
  db.prepare('INSERT OR IGNORE INTO session_owners(owner) VALUES(?)').run(owner);
  client.on('qr',qr=>{s.state='qr';s.qr=qr;s.qrAt=Date.now();});
  client.on('authenticated',()=>{s.state='authenticating';s.qr=null;});
  client.on('ready',()=>{void (async()=>{try{
    const compatibility=await client.pupPage.evaluate(installKeyCompatibility);
    if(!compatibility.wid||!compatibility.message)throw Error('Key compatibility unavailable');
    const mediaCompatibility=await client.pupPage.evaluate(installMediaIdentityCompatibility);
    if(!mediaCompatibility.ok)throw Error('Media identity compatibility unavailable');
    s.state='ready';s.qr=null;s.number=client.info?.wid?.user||null;
  }catch{s.state='error';console.error('whatsapp_key_compatibility_failed');}})();});
  if(!affiliateOwner(owner))client.on('message_create',m=>{void save(owner,m).catch(()=>{console.error('whatsapp_history_write_failed');s.state='history_error';});});
  if(!affiliateOwner(owner))client.on('message',m=>{void save(owner,m).catch(()=>{console.error('whatsapp_history_write_failed');s.state='history_error';});});
  client.on('message_ack',(m,ack)=>{try{normalizeMessage(m);if(!m?.id?._serialized)return;db.prepare('UPDATE messages SET ack=MAX(ack,?) WHERE owner=? AND id=?').run(Number(ack),owner,m.id._serialized);}catch{console.error('whatsapp_ack_write_failed');}});
  client.on('auth_failure',()=>{s.state='auth_failure';s.qr=null;});
  client.on('disconnected',()=>{s.state='disconnected';s.qr=null;});
  s.initialization=client.initialize().catch(error=>{s.state='error';s.qr=null;console.error(JSON.stringify({event:'whatsapp_initialization_failed',name:error?.name,reason:String(error?.message||'').replace(/https?:\/\/\S+/g,'[url]').replace(/\b\d{8,}\b/g,'[id]').slice(0,400)}));});
  return s;
}
async function body(req,max=20000){let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>max)throw Error('Mensagem muito grande.');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString()||'{}');}
const server=http.createServer(async(req,res)=>{
  const reply=(data,status=200)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));};
  if(req.url==='/health'&&req.method==='GET')return reply({ok:true,version:bridgeVersion});
  let owner,claims;try{claims=verifyTicketClaims(req.headers.authorization?.replace(/^Bearer /,''),secret);owner=claims.owner;}catch{return reply({error:'Unauthorized'},401);}
  const url=new URL(req.url,'http://localhost'),action=url.pathname;
  try{
    const policy=acceptPolicy(db,owner,claims);if(policy.changed){const current=sessions.get(owner);if(current){delete current.directory;if(policy.mode==='disabled')void stopDisabledSession(owner).catch(()=>console.error('whatsapp_disabled_close_pending'));}}
    if(action==='/policy'&&req.method==='POST')return reply({ok:true,mode:policy.mode,revision:policy.revision});
    if(!bridgeActionAllowed(policy.mode,action))return reply({error:'Esta função não foi liberada no modo do WhatsApp.',code:policy.mode==='send'?'WHATSAPP_SEND_ONLY':'PORTAL_WHATSAPP_DISABLED'},403);
    if(action==='/contacts-imported'&&req.method==='POST'){const current=sessions.get(owner);if(current?.allContactsJob?.result)delete current.allContactsJob;return reply({ok:true});}
    if(affiliateOwner(owner)&&!['/connect','/status','/all-contacts','/disconnect'].includes(action))return reply({error:'Ação indisponível para importação de afiliado.'},403);
    if(action==='/send-status'&&req.method==='GET'){const id=url.searchParams.get('requestId')||'';if(!/^[-a-f0-9]{36}$/.test(id))return reply({error:'Identificador inválido.'},400);const row=db.prepare('SELECT state,messageId,errorCode,failureStage,errorHint FROM sends WHERE owner=? AND requestId=?').get(owner,id);return reply(row?{...row,...(row.state==='uncertain'?{error:sendFailureText(row.errorCode)}:{})}:{state:'not_found'},row?200:404);}
    if(action==='/audit-ack'&&req.method==='POST'){try{return reply(acknowledgeArchive(db,owner,await body(req,128000)));}catch{return reply({error:'Confirmação de arquivo inválida.'},400);}}
    if(action==='/audit'&&req.method==='GET'){const team=teamReplyReadScope(claims);return reply({...auditMessages(db,owner,url.searchParams.get('cursor'),url.searchParams.get('phone'),policy.mode==='send'&&!team),...((team||policy.mode!=='send')?{receivedIncluded:true}:{})});}
    if(action==='/connect'&&req.method==='POST'){await connect(owner);return reply({ok:true});}
    const s=sessions.get(owner);if(s)s.lastSeen=Date.now();
    if(action==='/status'&&req.method==='GET')return reply({mode:policy.mode,connectionId:s?.startedAt?String(s.startedAt):null,state:s?.state||'disconnected',number:s?.number||null,qr:s?.qr&&Date.now()-s.qrAt<45000?await QRCode.toDataURL(s.qr,{width:280,margin:2}):null});
    if(action==='/disconnect'&&req.method==='POST'){
      if(!s)return reply({ok:true});
      if(s.state==='disconnecting')return reply({error:'Aguarde a desconexão atual.'},409);
      s.state='disconnecting';s.qr=null;
      let revoked=false;
      try{
        try{await s.client.logout();revoked=true;}catch{console.error('whatsapp_logout_failed');}
        // Logout can fail before destroying Chrome. Always close it before
        // replacing the local credentials; keep message history untouched.
        await closeClient(s.client);
        const directory=s.client.authStrategy.userDataDir;
        if(directory&&existsSync(directory))renameSync(directory,directory+'.disconnected-'+Date.now());
        sessions.delete(owner);
        db.prepare('DELETE FROM session_owners WHERE owner=?').run(owner);
        return reply({ok:true,warning:revoked?null:'Conexão local removida. Confira Aparelhos conectados no celular e remova a sessão antiga, se ela ainda aparecer.'});
      }catch{s.state='error';return reply({error:'Não foi possível encerrar a sessão. Tente desconectar novamente.'},503);}
    }
    if(action==='/all-contacts'&&req.method==='GET'){
      if(s?.state!=='ready')return reply({error:'Conecte o WhatsApp primeiro.'},409);
      const job=contactImportJob(s,p=>allContacts(s.client,p),Date.now(),data=>console.error(JSON.stringify(data)));
      if(job.error)return reply({error:'Não foi possível preparar os contatos. Uma nova tentativa será feita automaticamente.',retryAfter:Math.max(1,Math.ceil((job.retryAt-Date.now())/1000))},503);
      return job.result?reply(job.result):reply({pending:true,...job.progress},202);
    }
    if(action==='/chats'&&req.method==='GET'){
      if(s?.state!=='ready')return reply(listContacts(db,owner));
      const snapshot=await directorySnapshot(db,owner,s,()=>chatDirectory(s.client),{retain:()=>canReadConversations(db,owner),onError:error=>{s.state='error';console.error(JSON.stringify({event:'whatsapp_directory_refresh_failed',name:error?.name||'Error',cached:!!s.directory,code:error?.message==='directory_timeout'?'timeout':'read_failed'}));}});
      if(snapshot.error)return reply({error:'A lista de conversas está demorando para atualizar. Tente novamente em instantes.'},503);
      return reply(snapshot.rows);
    }
    if(action==='/group-contacts'&&req.method==='GET'){
      if(s?.state!=='ready')return reply({error:'Conecte o WhatsApp primeiro.'},409);
      const id=url.searchParams.get('group')||'';if(!groupId(id))return reply({error:'Grupo inválido.'},400);
      const jobs=s.groupExports||(s.groupExports=new Map());let job=jobs.get(id);
      if(!job||Date.now()-job.at>300000){
        job={at:Date.now(),result:null,error:false};jobs.set(id,job);
        void groupContacts(s.client,id).then(result=>job.result=result).catch(()=>job.error=true);
      }
      if(job.error)return reply({error:'Não foi possível ler os participantes. Tente novamente em alguns minutos.'},503);
      return job.result?reply(job.result):reply({pending:true},202);
    }
    if(action==='/media'&&req.method==='GET'){
      const id=url.searchParams.get('id')||'',row=db.prepare('SELECT mediaKey,mime,filename,direction FROM messages WHERE owner=? AND id=?').get(owner,id);
      if(policy.mode==='send'&&row?.direction!=='sent')return reply({error:'Somente anexos enviados pelo portal estão disponíveis neste modo.'},403);
      if(!row?.mediaKey||!existsSync(path.join(mediaDir,row.mediaKey)))return reply({error:'Mídia não encontrada.'},404);
      const file=path.join(mediaDir,row.mediaKey),length=statSync(file).size,inline=/^(?:image\/(?:jpeg|png|webp|gif|avif)|audio\/[^;]+|video\/[^;]+)(?:;.*)?$/.test(String(row.mime||''))||row.mime==='application/pdf',base={'content-type':row.mime||'application/octet-stream','cache-control':'private, max-age=3600','x-content-type-options':'nosniff','accept-ranges':'bytes','content-disposition':`${inline?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent(mediaFilename(row.filename,row.mime))}`};
      if(!length){res.writeHead(req.headers.range?416:200,{...base,'content-length':'0',...(req.headers.range?{'content-range':'bytes */0'}:{})});return res.end();}
      let start=0,end=length-1;
      if(req.headers.range){const range=req.headers.range.match(/^bytes=(\d*)-(\d*)$/);if(!range||(!range[1]&&!range[2])){res.writeHead(416,{...base,'content-range':`bytes */${length}`});return res.end();}start=range[1]?Number(range[1]):Math.max(0,length-Number(range[2]));end=range[1]&&range[2]?Math.min(Number(range[2]),length-1):length-1;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=length||(!range[1]&&Number(range[2])===0)){res.writeHead(416,{...base,'content-range':`bytes */${length}`});return res.end();}}
      res.writeHead(req.headers.range?206:200,{...base,...(req.headers.range?{'content-range':`bytes ${start}-${end}/${length}`} : {}),'content-length':String(end-start+1)});
      const stream=createReadStream(file,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());return stream.pipe(res);
    }
    if(['/delete-message','/restore-messages'].includes(action)&&req.method==='POST'){
      const input=await body(req);if(!safeChat(input.chat))return reply({error:'Selecione uma conversa.'},400);
      const ids=contactIds(db,owner,input.chat);
      if(action==='/restore-messages')return reply({ok:true,restored:restoreMessages(db,owner,ids)});
      if(input.confirmed!==true)return reply({error:'Confirme para apagar a mensagem do portal.'},400);
      return hideMessage(db,owner,ids,input)?reply({ok:true}):reply({error:'Mensagem não encontrada nesta conversa.'},404);
    }
    if(action==='/messages'&&req.method==='GET'){
      const chat=url.searchParams.get('chat')||'';if(!safeChat(chat))return reply({error:'Selecione uma conversa.'},400);
      // Reconcile the selected conversation, including messages received while
      // the test was disconnected. A single in-flight read per chat prevents overlap.
      if(s?.state==='ready'){
        const previous=s.refreshes.get(chat);
        if(!previous||(!previous.promise&&Date.now()-previous.at>15000)){
          const refresh={at:Date.now(),promise:null};s.refreshes.set(chat,refresh);
          refresh.promise=(async()=>{try{
            try{for(const pair of await s.client.getContactLidAndPhone([chat]))rememberContact(db,owner,pair);}catch{/* Identity lookup must not block history. */}
            const conversation=await s.client.getChatById(chat);
            conversation.id={...conversation.id,_serialized:serializedKey(conversation.id)||chat};
            const items=await conversation.fetchMessages({limit:30});
            for(const item of items)await save(owner,item);
            console.log(JSON.stringify({event:'whatsapp_history_reconciled',count:items.length}));
          }catch(error){
            const reason=String(error?.message||'');
            if(/detached Frame|Target closed|Session closed|browser has disconnected/i.test(reason)){s.state='error';s.qr=null;}
            console.error(JSON.stringify({event:'whatsapp_history_read_failed',reason:reason.replace(/https?:\/\/\S+/g,'[url]').replace(/\b\d{8,}\b/g,'[id]').slice(0,300)}));
          }finally{refresh.at=Date.now();refresh.promise=null;}})();
        }
      }
      const ids=contactIds(db,owner,chat);
      return reply(db.prepare('SELECT id,body,direction,stamp,ack,mediaKey,mediaKind,mime,filename,mediaSize,mediaState FROM messages WHERE owner=? AND chat IN ('+ids.map(()=>'?').join(',')+') AND NOT EXISTS(SELECT 1 FROM hidden_messages h WHERE h.owner=messages.owner AND h.id=messages.id) ORDER BY stamp DESC,rowid DESC LIMIT 100').all(owner,...ids).reverse().map(({mediaKey,...item})=>({...item,mediaKind:mediaKey||item.mediaState?item.mediaKind:null,mediaUrl:mediaKey?'/api/agent/whatsapp/media?id='+encodeURIComponent(item.id):null})));
    }
    if(action==='/send'&&req.method==='POST'){
      const input=await body(req,11500000);
      if(!sendAllowed(process.env,input,claims))return reply({error:'Envios bloqueados até confirmação do responsável.',code:'sending_disabled'},403);
      if(s?.state!=='ready')return reply({error:'Conecte o WhatsApp primeiro.'},409);
      const chat=String(input.chat||''),text=String(input.text||'').trim(),requestId=String(input.requestId||''),media=input.media;
      if(media&&typeof media==='object'){const base=String(media.mime||'').toLowerCase().split(';')[0].trim();const aliases={'audio/x-m4a':'audio/mp4','audio/m4a':'audio/mp4','audio/mp3':'audio/mpeg','audio/x-mpeg':'audio/mpeg','audio/opus':'audio/ogg','audio/x-wav':'audio/wav','audio/wave':'audio/wav','audio/3gpp':'audio/mp4','audio/amr':'audio/ogg','audio/x-webm':'audio/webm','image/jpg':'image/jpeg'};media.mime=aliases[base]||base;if(!['image','audio','video','file'].includes(media.kind))media.kind=media.mime.startsWith('image/')?'image':media.mime.startsWith('audio/')?'audio':media.mime.startsWith('video/')?'video':'file';if(media.kind==='audio'&&!/^audio\/(ogg|webm|mpeg|mp4|wav)$/.test(media.mime))media.mime='audio/webm';if(typeof media.data==='string')media.data=media.data.replace(/^data:[^,]*,/,'').replace(/\s+/g,'');}
      const validDocument=media?.kind==='file'&&((media.mime==='application/pdf'&&/\.pdf$/i.test(String(media.filename||'')))||(media.mime==='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'&&/\.xlsx$/i.test(String(media.filename||'')))||(media.mime==='application/vnd.ms-excel'&&/\.xls$/i.test(String(media.filename||''))));
      const validMedia=media&&['image','audio','video','file'].includes(media.kind)&&typeof media.data==='string'&&media.data.length>0&&media.data.length<=11200000&&((media.kind==='image'&&/^image\/(jpeg|png|webp|gif)$/.test(media.mime))||(media.kind==='audio'&&/^audio\/(ogg|webm|mpeg|mp4|wav)$/.test(media.mime))||(media.kind==='video'&&/^video\/(mp4|webm)$/.test(media.mime))||validDocument);
      if(!safeChat(chat))return reply({error:'Selecione uma conversa válida para enviar.',code:'invalid_chat'},400);
      if(!/^[-a-f0-9]{36}$/.test(requestId))return reply({error:'Identificador de envio inválido. Tente novamente.',code:'invalid_request'},400);
      if(text.length>4000)return reply({error:'Mensagem muito longa.',code:'text_too_long'},400);
      if(!text&&!validMedia)return reply({error:media?'Formato de arquivo não aceito para envio no WhatsApp.':'Escreva uma mensagem ou anexe um arquivo.',code:'invalid_media'},400);
      const old=db.prepare('SELECT state,messageId FROM sends WHERE owner=? AND requestId=?').get(owner,requestId);
      if(old)return reply({...old,...(old.state==='sent'?{}:{error:'Este envio ainda não foi confirmado. Confira no celular antes de tentar novamente.'})},old.state==='sent'?200:old.state==='pending'&&req.headers.prefer==='respond-async'?202:409);
      if(s.busy||Date.now()-s.lastSend<3000)return reply({error:'Aguarde o envio atual.'},429);
      const automatic=reserveAutomation(db,s.number?'number:'+s.number:owner,input,chat,new Date(),claims);if(!automatic.allowed)return reply({error:automatic.code==='automation_daily_limit'?'Limite diário de '+automatic.limit+(automatic.kind==='birthday'?' aniversários':' avisos de reunião')+' atingido. Nenhum envio realizado.':automatic.code==='automation_duplicate'?'Este aviso automático já foi processado.':automatic.code==='automation_spacing'?'Aguardando o intervalo de 3 minutos entre avisos automáticos.':'Aviso automático expirado ou não permitido.',code:automatic.code,retryAfterSeconds:automatic.retryAfterSeconds||null,notSent:true},429);
      s.busy=true;
      db.prepare("INSERT INTO sends(owner,requestId,state) VALUES(?,?,'pending')").run(owner,requestId);
      const perform=async()=>{try{
        const m=validMedia?await sendMedia(s.client,chat,{data:media.data,mime:media.mime,filename:String(media.filename||'').slice(0,240),caption:text,voice:media.kind==='audio'&&/^audio\/ogg(?:;|$)/i.test(media.mime)}):await sendText(s.client,chat,text);if(chat.endsWith('@c.us')&&m.to?.endsWith('@lid'))rememberContact(db,owner,{lid:m.to,pn:chat});await save(owner,m,validMedia?{data:media.data,mimetype:media.mime,filename:String(media.filename||'').slice(0,240)}:null,true);
        db.prepare("UPDATE sends SET state='sent',messageId=? WHERE owner=? AND requestId=?").run(m.id._serialized,owner,requestId);s.lastSend=Date.now();
        return {data:{state:'sent',messageId:m.id._serialized},status:200};
      }catch(error){const code=sendErrorCode(error);const failure=recordSendFailure(db,owner,requestId,error,code);console.error(JSON.stringify({event:'whatsapp_send_failed',code,stage:failure.stage,hint:sendFailureHint(error),hasMessageId:!!failure.messageId,name:error?.name||'Error'}));return {data:{error:sendFailureText(code),state:'uncertain',code,...(failure.messageId?{messageId:failure.messageId}:{})},status:502};}finally{s.busy=false;}};
      if(req.headers.prefer==='respond-async'){void perform().catch(()=>{s.busy=false;console.error('whatsapp_async_send_failed');});return reply({state:'pending',requestId},202);}
      const result=await perform();return reply(result.data,result.status);
    }
    return reply({error:'Não encontrado'},404);
  }catch{return reply({error:'A conexão não respondeu. Confira o status e tente novamente.'},503);}
});
server.requestTimeout=65000;
const recovery=sessionRecovery({owners:()=>db.prepare('SELECT owner FROM session_owners').all().map(row=>row.owner).filter(owner=>!affiliateOwner(owner)).slice(0,maxSessions),sessions,connect,eligible:owner=>sessionPolicy(db,owner).mode!=='disabled',onError:()=>console.error('whatsapp_session_restore_failed')});
server.listen(Number(process.env.PORT||3088),process.env.HOST||'127.0.0.1',()=>{
 console.log(JSON.stringify({event:'whatsapp_bridge_started',port:server.address().port}));void recovery.tick();
});
const recoveryTimer=setInterval(()=>{void recovery.tick().catch(()=>console.error('whatsapp_recovery_failed'));},30000);recoveryTimer.unref();
const affiliateCleanup=setInterval(()=>{for(const [owner,s] of sessions){if(!affiliateOwner(owner)||s.state==='disconnecting'||Date.now()-(s.lastSeen||0)<900000)continue;s.state='disconnecting';void (async()=>{try{await s.client.logout();}catch{}await closeClient(s.client);sessions.delete(owner);db.prepare('DELETE FROM session_owners WHERE owner=?').run(owner);})().catch(()=>console.error('affiliate_session_cleanup_failed'));}},60000);affiliateCleanup.unref();
async function stopDisabledSession(owner){const current=sessions.get(owner);if(!current||current.busy||current.closing)return;current.closing=closeClient(current.client);await current.closing;if(sessions.get(owner)===current)sessions.delete(owner);}
const policyCleanup=setInterval(()=>{for(const owner of sessions.keys())if(sessionPolicy(db,owner).mode==='disabled')void stopDisabledSession(owner).catch(()=>console.error('whatsapp_disabled_close_pending'));},5000);policyCleanup.unref();
async function stop(){recovery.stop();clearInterval(recoveryTimer);server.close();await Promise.allSettled([...sessions.values()].map(s=>closeClient(s.client)));db.close();process.exit(0);}
process.on('SIGTERM',()=>{void stop();});process.on('SIGINT',()=>{void stop();});
