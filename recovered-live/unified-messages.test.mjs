import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {messagePreferences,setMessageMuted,setConversationArchived,unifiedMessagesRoute} from './worker/unified-messages.js';

function fixture(){
 const db=new DatabaseSync(':memory:');
 const adapter={prepare(sql){let args=[];return{bind(...v){args=v;return this},async run(){const r=db.prepare(sql).run(...args);return{meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}},async first(){return db.prepare(sql).get(...args)},async all(){return{results:db.prepare(sql).all(...args)}}}},
 async batch(statements){db.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
 return{db,env:{DB:adapter},close:()=>db.close()};
}

test('mute is persisted per agent and does not leak to another agent',async()=>{
 const f=fixture();try{
  assert.deepEqual(await messagePreferences(f.env,'a@example.invalid'),{muted:false,archives:[]});
  await setMessageMuted(f.env,'a@example.invalid',true);
  assert.equal((await messagePreferences(f.env,'a@example.invalid')).muted,true);
  assert.equal((await messagePreferences(f.env,'b@example.invalid')).muted,false);
  await setMessageMuted(f.env,'a@example.invalid',false);
  assert.equal((await messagePreferences(f.env,'a@example.invalid')).muted,false);
 }finally{f.close();}
});

test('archives are per agent and per channel, with stamp for new-message return',async()=>{
 const f=fixture();try{
  await setConversationArchived(f.env,'a@example.invalid',{channel:'team',key:'Assistant@Example.Invalid',archived:true,stamp:42});
  await setConversationArchived(f.env,'a@example.invalid',{channel:'whatsapp',key:'18575550100@c.us',archived:true,stamp:1700000000});
  const prefs=await messagePreferences(f.env,'a@example.invalid');
  assert.deepEqual(prefs.archives.sort((x,y)=>x.channel.localeCompare(y.channel)),[
   {channel:'team',key:'assistant@example.invalid',stamp:42},
   {channel:'whatsapp',key:'18575550100@c.us',stamp:1700000000}]);
  assert.deepEqual((await messagePreferences(f.env,'b@example.invalid')).archives,[]);
  await setConversationArchived(f.env,'a@example.invalid',{channel:'team',key:'assistant@example.invalid',archived:false});
  assert.equal((await messagePreferences(f.env,'a@example.invalid')).archives.length,1);
  await assert.rejects(()=>setConversationArchived(f.env,'a@example.invalid',{channel:'agents-only',key:'x',archived:true}),/Canal inválido/);
  await assert.rejects(()=>setConversationArchived(f.env,'a@example.invalid',{channel:'team',key:'',archived:true}),/Conversa inválida/);
 }finally{f.close();}
});

test('route requires an approved agent session and same-origin JSON writes',async()=>{
 const f=fixture();try{
  const auth={email:async()=> 'a@example.invalid',access:async()=>({account:{isActive:1,status:'approved',accountType:'agent'}})};
  const get=await unifiedMessagesRoute(new Request('https://www.affinityfc.org/api/agent/message-preferences'),f.env,auth);
  assert.equal(get.status,200);assert.deepEqual(await get.json(),{muted:false,archives:[]});
  const cross=await unifiedMessagesRoute(new Request('https://www.affinityfc.org/api/agent/message-preferences',{method:'POST',headers:{origin:'https://evil.example.invalid','content-type':'application/json'},body:JSON.stringify({action:'mute',muted:true})}),f.env,auth);
  assert.equal(cross.status,403);
  const post=await unifiedMessagesRoute(new Request('https://www.affinityfc.org/api/agent/message-preferences',{method:'POST',headers:{origin:'https://www.affinityfc.org','content-type':'application/json'},body:JSON.stringify({action:'mute',muted:true})}),f.env,auth);
  assert.equal(post.status,200);assert.equal((await messagePreferences(f.env,'a@example.invalid')).muted,true);
  const noSession=await unifiedMessagesRoute(new Request('https://www.affinityfc.org/api/agent/message-preferences'),f.env,{email:async()=>null,access:async()=>({})});
  assert.equal(noSession.status,401);
  const assistant=await unifiedMessagesRoute(new Request('https://www.affinityfc.org/api/agent/message-preferences'),f.env,{email:async()=>'assistant@example.invalid',access:async()=>({account:{isActive:1,status:'approved',accountType:'assistant'}})});
  assert.equal(assistant.status,403);
  assert.equal(await unifiedMessagesRoute(new Request('https://www.affinityfc.org/outra'),f.env,auth),null);
 }finally{f.close();}
});

test('unified panel keeps team and whatsapp lists isolated with tabs, badge, sound, mute and archives',()=>{
 const ui=readFileSync(new URL('./public/internal-messenger.js',import.meta.url),'utf8');
 // Abas separadas com identidade propria; trocar de aba fecha a conversa.
 assert.match(ui,/data-tab="team"[^>]*>Equipe/);
 assert.match(ui,/data-tab="whatsapp"[^>]*>WhatsApp/);
 assert.match(ui,/function switchTab/);
 // Selo da assistente com WhatsApp x so portal.
 assert.match(ui,/whatsappConfigured/);
 assert.match(ui,/só portal/);
 // Filtros incluindo arquivadas, modo mudo persistido no servidor.
 assert.match(ui,/data-filter="archived"[^>]*>Arquivadas/);
 assert.match(ui,/message-preferences/);
 assert.match(ui,/data-mute/);
 // Aba WhatsApp usa a sessao do portal do proprio agente, nunca a de agentes.
 assert.match(ui,/\/api\/agent\/whatsapp\//);assert.match(ui,/waApi\('chats'\)/);
 assert.doesNotMatch(ui,/agent-team|agentTeam|agents-only/);
 // Badge soma as duas abas; som respeita o mudo.
 assert.match(ui,/const team=teamUnread\(\),unread=team\+waUnread/);
 assert.match(ui,/!muted/);
});

test('mobile: tocar no nome abre a conversa visivel, sem pilula WhatsApp na barra superior',()=>{
 const portal=readFileSync(new URL('./worker/affinity-agent-whatsapp-portal.js',import.meta.url),'utf8');
 // openChat tira a lista da frente no celular; ☰ volta a lista.
 assert.match(portal,/active=n;document\.getElementById\('app'\)\?\.classList\.remove\('show-list'\)/);
 assert.match(portal,/chat-open/);
 // Mobile nasce na lista e nao auto-abre a primeira conversa.
 assert.match(portal,/if\(matchMedia\('\(max-width:680px\)'\)\.matches\)\$\('#app'\)\.classList\.add\('show-list'\)/);
 assert.match(portal,/if\(!active&&connected&&!matchMedia\('\(max-width:680px\)'\)\.matches\)/);
 // Sem pilula WhatsApp na barra superior: WhatsApp fica so dentro do balao de mensagens de baixo.
 const menu=readFileSync(new URL('./public/agent-unified-menu.js',import.meta.url),'utf8');
 assert.doesNotMatch(menu,/agent-mobile-whatsapp|unified-whatsapp-badge-mobile/);
 const counts=readFileSync(new URL('./public/menu-communication-counts.js',import.meta.url),'utf8');
 assert.doesNotMatch(counts,/unified-whatsapp-badge-mobile/);
 // Lista nao re-renderiza entre o toque e o clique (troca de conversa no iOS).
 assert.match(portal,/listTouching/);
 assert.match(portal,/pointerdown/);
 // Arquivada no WhatsApp: fora de Todas/Nao lidas/badge, so no filtro Arquivadas.
 const uiArchived=readFileSync(new URL('./public/internal-messenger.js',import.meta.url),'utf8');
 assert.match(uiArchived,/const waArchived=c=>!!c\?\.archived/);
 assert.match(uiArchived,/waUnreadTotal/);
 assert.match(portal,/scope==='archived'\?x\.archived:!x\.archived/);
 // Foto de celular: HEIC aceito e imagem grande reduzida para JPEG antes de enviar.
 assert.match(portal,/image\/heic/);
 const draft=readFileSync(new URL('./public/whatsapp-media-draft.js',import.meta.url),'utf8');
 assert.match(draft,/needsImageConversion/);
 assert.match(draft,/compressImageBlob/);
 assert.match(uiArchived,/compressImage/);
 // Painel unificado: toque seleciona, nome volta a lista.
 const ui=readFileSync(new URL('./public/internal-messenger.js',import.meta.url),'utf8');
 assert.match(ui,/im-selected/);
 assert.match(ui,/\$\('\.im-person'\)\.onclick=\(\)=>panel\.classList\.remove\('im-selected'\)/);
});

test('balloon shows received WhatsApp image instead of bare [Imagem]',()=>{
 const ui=readFileSync(new URL('./public/internal-messenger.js',import.meta.url),'utf8');
 // Aba Equipe (assistente pelo WhatsApp): [Imagem] vira imagem clicavel
 // buscada pelo procedimento ja publicado, com ampliacao em nova aba.
 assert.match(ui,/crm\.internalMessageAudio/);
 assert.match(ui,/Carregando imagem/);
 assert.match(ui,/Imagem recebida no WhatsApp/);
 assert.match(ui,/Toque para ampliar/);
 // Aba WhatsApp: imagem clicavel e placeholder com nova tentativa.
 assert.match(ui,/Imagem ainda carregando/);
});
