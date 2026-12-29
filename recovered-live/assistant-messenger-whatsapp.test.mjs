import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {dispatchAssistantWhatsapp,syncAssistantWhatsappInbound,assistantWhatsappAudio,assistantWhatsappSession} from './worker/assistant-messenger-whatsapp.js';
import {savePortalMessage} from './worker/portal-message-send.js';

function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec(`CREATE TABLE portalAssistants(id INTEGER PRIMARY KEY,owner TEXT,email TEXT,name TEXT,whatsappPhone TEXT,active INTEGER DEFAULT 1,deletedAt TEXT);
 CREATE TABLE assistantAgentAccess(assistantId INTEGER,owner TEXT,active INTEGER DEFAULT 1);
 CREATE TABLE adminAccounts(email TEXT,name TEXT);
 INSERT INTO adminAccounts VALUES('a@example.invalid','Rafael Cunha'),('b@example.invalid','Outro Agente');
 CREATE TABLE portalMessages(id INTEGER PRIMARY KEY AUTOINCREMENT,senderEmail TEXT,recipientEmail TEXT,body TEXT,sentAt TEXT DEFAULT CURRENT_TIMESTAMP,readAt TEXT,deletedAt TEXT,deletedBy TEXT,senderMode TEXT DEFAULT 'agent');
 INSERT INTO portalAssistants VALUES(1,'a@example.invalid','assistant@example.invalid','Synthetic','+18575550100',1,NULL),(2,'b@example.invalid','other@example.invalid','Other','+18575550199',1,NULL);
 INSERT INTO assistantAgentAccess VALUES(1,'a@example.invalid',1),(2,'b@example.invalid',1);`);
 const adapter={prepare(sql){let args=[];return{bind(...v){args=v;return this},async run(){const r=db.prepare(sql).run(...args);return{meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}},async first(){return db.prepare(sql).get(...args)},async all(){return{results:db.prepare(sql).all(...args)}}}},
 async batch(statements){db.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
 const env={DB:adapter,WHATSAPP_BRIDGE_URL:'https://bridge.example.invalid',WHATSAPP_BRIDGE_SECRET:'synthetic-secret'};
 return{db,env,close:()=>db.close()};
}

test('dispatch only to linked assistant with whatsapp; other agent and agent-peer are skipped',async()=>{
 const f=fixture();try{
  const sent=[];
  const transport=async(url,options)=>{sent.push(JSON.parse(options.body));return{state:'sent'};};
  const ok=await dispatchAssistantWhatsapp(f.env,{sender:'a@example.invalid',recipient:'assistant@example.invalid',body:'Olá',messageId:1,transport});
  assert.equal(ok.status,'sent');assert.equal(sent.length,1);
  assert.equal(sent[0].chat,'18575550100@c.us');assert.match(sent[0].text,/^💬 Rafael Cunha\nOlá$/);assert.doesNotMatch(sent[0].text,/Portal Affinity/);
  // A ponte recusa requestId fora do formato UUID (36 chars) no preflight.
  assert.match(sent[0].requestId,/^[-a-f0-9]{36}$/);
  const prefixed=await dispatchAssistantWhatsapp(f.env,{sender:'a@example.invalid',recipient:'assistant@example.invalid',body:'Oi',messageId:9,requestId:'portal-6ddfb956-deb4-428c-a4a7-5cc6df5761d1',transport});
  assert.equal(prefixed.status,'sent');assert.equal(sent[1].requestId,'6ddfb956-deb4-428c-a4a7-5cc6df5761d1');
  const wrongAgent=await dispatchAssistantWhatsapp(f.env,{sender:'b@example.invalid',recipient:'assistant@example.invalid',body:'Oi',messageId:2,transport});
  assert.equal(wrongAgent.status,'skipped');
  const agentPeer=await dispatchAssistantWhatsapp(f.env,{sender:'a@example.invalid',recipient:'b@example.invalid',body:'Oi',messageId:3,transport});
  assert.equal(agentPeer.status,'skipped');assert.equal(sent.length,2);
 }finally{f.close();}
});

test('attachment is pass-through media payload and failure never throws',async()=>{
 const f=fixture();try{
  const sent=[];
  const ok=await dispatchAssistantWhatsapp(f.env,{sender:'a@example.invalid',recipient:'assistant@example.invalid',body:'Segue',messageId:4,attachment:{filename:'doc.pdf',mime:'application/pdf',data:'QUJD'},transport:async(u,o)=>{sent.push(JSON.parse(o.body));return{state:'sent'};}});
  assert.equal(ok.status,'sent');assert.match(sent[0].text,/^💬 Rafael Cunha\nSegue$/);assert.equal(sent[0].media.filename,'doc.pdf');assert.equal(sent[0].media.data,'QUJD');
  const failed=await dispatchAssistantWhatsapp(f.env,{sender:'a@example.invalid',recipient:'assistant@example.invalid',body:'Oi',messageId:5,transport:async()=>{throw Object.assign(Error('x'),{code:'send_failed'});}});
  assert.equal(failed.status,'failed');
  assert.equal(f.db.prepare("SELECT status FROM portalMessageWhatsapp WHERE messageId=5").get().status,'failed');
 }finally{f.close();}
});

test('savePortalMessage in agent mode dispatches; assistant mode does not',async()=>{
 const f=fixture();try{
  // Sem transporte injetavel aqui: ponte falsa via WHATSAPP_RELAY
  const calls=[];
  f.env.WHATSAPP_RELAY={fetch:async(url,init)=>{calls.push(String(url));return Response.json({state:'sent'});}};
  const id=await savePortalMessage(f.env,{sender:'a@example.invalid',recipient:'assistant@example.invalid',body:'Teste',mode:'agent'});
  assert.ok(id>0);assert.equal(calls.length,1);
  await savePortalMessage(f.env,{sender:'assistant@example.invalid',recipient:'a@example.invalid',body:'Resposta',mode:'assistant'});
  assert.equal(calls.length,1);
 }finally{f.close();}
});

test('inbound mirrors only unique linked assistant, dedupes, stores audio for player',async()=>{
 const f=fixture();try{
  const audit=async()=>({messages:[
   {cursor:1,direction:'received',id:'m1',phone:'18575550100@c.us',body:'Recebido, obrigada'},
   {cursor:2,direction:'received',id:'m2',phone:'18575550100@c.us',body:'',mediaKind:'audio',mime:'audio/ogg',data:'T0dnUw=='},
   {cursor:3,direction:'received',id:'m3',phone:'19995550000@c.us',body:'desconhecido'},
   {cursor:4,direction:'sent',id:'m4',phone:'18575550100@c.us',body:'eco'}
  ],more:false});
  const first=await syncAssistantWhatsappInbound(f.env,'a@example.invalid',{audit});
  assert.equal(first.inserted,2);
  const rows=f.db.prepare('SELECT senderEmail,recipientEmail,body,senderMode FROM portalMessages ORDER BY id').all();
  assert.equal(rows.length,2);assert.equal(rows[0].senderEmail,'assistant@example.invalid');
  assert.equal(rows[0].recipientEmail,'a@example.invalid');assert.equal(rows[0].senderMode,'assistant');
  assert.match(rows[1].body,/áudio recebido/);
  const audio=await assistantWhatsappAudio(f.env,{messageId:2,viewer:'a@example.invalid'});
  assert.equal(audio.data,'T0dnUw==');
  assert.equal(await assistantWhatsappAudio(f.env,{messageId:2,viewer:'b@example.invalid'}),null);
  // reprocessar o mesmo lote nao duplica (cursor avancou; auditoria vazia)
  const again=await syncAssistantWhatsappInbound(f.env,'a@example.invalid',{audit:async()=>({messages:[],more:false})});
  assert.equal(again.inserted,0);
  assert.equal(f.db.prepare('SELECT count(*) n FROM portalMessages').get().n,2);
 }finally{f.close();}
});

test('rota e o WhatsApp do portal do agente, nunca o exclusivo de agentes',async()=>{
 assert.equal(assistantWhatsappSession('A@Example.Invalid'),'a@example.invalid');
 const f=fixture();try{
  let claims=null;
  const transport=async(url,options)=>{const token=await options.authorization();claims=JSON.parse(Buffer.from(token.replace('Bearer ','').split('.')[0],'base64url').toString());return{state:'sent'};};
  const ok=await dispatchAssistantWhatsapp(f.env,{sender:'a@example.invalid',recipient:'assistant@example.invalid',body:'Oi',messageId:9,transport});
  assert.equal(ok.status,'sent');
  assert.equal(claims.owner,'a@example.invalid');
  assert.equal(claims.purpose,undefined);
  assert.ok(!String(claims.owner).includes('agent-team'));
 }finally{f.close();}
});

test('retorno pela ponte real: auditoria sem receivedIncluded espelha resposta da assistente',async()=>{
 const f=fixture();try{
  // Resposta identica a da ponte na sessao do portal do agente: sem a flag
  // receivedIncluded (ela so vem na sessao exclusiva de agentes).
  f.env.WHATSAPP_RELAY={fetch:async(url)=>{
   const cursor=Number(new URL(String(url)).searchParams.get('cursor')||0);
   if(cursor>=1)return Response.json({messages:[],cursor,more:false});
   return Response.json({messages:[{cursor:1,direction:'received',id:'wa-1',phone:'18575550100@c.us',body:'Oi, ja subi a apolice'}],cursor:1,more:false});
  }};
  const result=await syncAssistantWhatsappInbound(f.env,'a@example.invalid');
  assert.equal(result.inserted,1);
  const rows=f.db.prepare('SELECT senderEmail,recipientEmail,body FROM portalMessages').all();
  assert.equal(rows.length,1);
  assert.equal(rows[0].senderEmail,'assistant@example.invalid');
  assert.equal(rows[0].recipientEmail,'a@example.invalid');
  assert.equal(rows[0].body,'Oi, ja subi a apolice');
 }finally{f.close();}
});

test('inbound image is stored for the balloon and old [Imagem] fetches on demand',async()=>{
 const f=fixture();try{
  const audit=async()=>({messages:[
   {cursor:1,direction:'received',id:'img-1',phone:'18575550100@c.us',body:'[Imagem]',mediaKind:'image',mime:'image/jpeg',data:'iVBORw=='},
   {cursor:2,direction:'received',id:'img-2',phone:'18575550100@c.us',body:'[Imagem]',mediaKind:'image',mime:'image/jpeg',mediaState:'pending'}
  ],more:false});
  const first=await syncAssistantWhatsappInbound(f.env,'a@example.invalid',{audit});
  assert.equal(first.inserted,2);
  const image=await assistantWhatsappAudio(f.env,{messageId:1,viewer:'a@example.invalid'});
  assert.equal(image.mime,'image/jpeg');assert.equal(image.data,'iVBORw==');assert.equal(image.kind,'image');
  assert.equal(await assistantWhatsappAudio(f.env,{messageId:1,viewer:'b@example.invalid'}),null);
  // Mensagem antiga sem bytes: busca na ponte sob demanda e guarda.
  const calls=[];
  f.env.WHATSAPP_RELAY={fetch:async(url)=>{calls.push(String(url));return new Response(new Uint8Array([137,80,78,71]),{headers:{'content-type':'image/png'}});}};
  const fetched=await assistantWhatsappAudio(f.env,{messageId:2,viewer:'a@example.invalid'});
  assert.equal(fetched.mime,'image/png');assert.equal(fetched.data,'iVBORw==');
  assert.equal(calls.length,1);assert.match(calls[0],/\/media\?id=img-2$/);
  const again=await assistantWhatsappAudio(f.env,{messageId:2,viewer:'a@example.invalid'});
  assert.equal(again.data,'iVBORw==');assert.equal(calls.length,1);
 }finally{f.close();}
});
