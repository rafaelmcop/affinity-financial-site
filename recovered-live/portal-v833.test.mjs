import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {launchBrowser} from './test-support/browser.mjs';import {renderWhatsAppPage} from './worker/affinity-agent-whatsapp-portal.js';

// v833 (Rafael 2026-12-24 09:50 ET): agenda nova chegou, mas WhatsApp sem
// marcador v832 e so a primeira conversa abria. Casca antiga presa (bfcache/
// snapshot) + gesto iOS. Correcao: checagem de versao embutida na propria
// pagina do WhatsApp e no watchdog comparando com a versao da casca,
// marcador v833 grande, gesto tolerante, lista sem duplicar/sobrepor.
const chats=[1,2,3,4].map(i=>({chat:`1857555010${i}@c.us`,label:`Contato ${i}`,phone:`+1857555010${i}`,archived:false,isGroup:false,stamp:5-i,count:1}));
// duplicado mesmo telefone (@lid) nao pode virar segunda linha sobreposta
chats.push({chat:'999888777666@lid',label:'Contato 2',phone:'+18575550102',archived:false,isGroup:false,stamp:1,count:0});

test('v833: marcador, checagem embutida e headers no-store',async()=>{
 const page=renderWhatsAppPage();
 assert.ok(page.includes('id="portalVersionMarker"')&&page.includes('>v833</span>'),'marcador v833 ausente');
 assert.ok(page.includes("window.__affinityPortalVersion=V")&&page.includes("fetch('/portal-version.json'"),'sem checagem embutida');
 assert.ok(page.includes('e.persisted'),'bfcache nao tratado');
 assert.ok(!page.includes('20261219-ajustes'),'menu antigo referenciado');
 const watchdog=await readFile(new URL('./public/portal-chrome-watchdog.js',import.meta.url),'utf8');
 assert.ok(watchdog.includes('server === "v833"'),'watchdog nao compara com a propria casca');
 assert.ok(watchdog.includes('portalv'),'reload sem fura-cache');
 const worker=await readFile(new URL('./worker/current-worker.js',import.meta.url),'utf8');
 assert.ok(worker.includes("version:'v833'")&&!worker.includes("version:'v832'"),'versao do servidor nao e v833');
 assert.ok(worker.includes('no-store, no-cache, must-revalidate'),'HTML do portal sem no-store forte');
});

test('mobile: toque longo com leve movimento abre 2a, 3a e 4a conversas com lista re-renderizando',async()=>{
 const browser=await launchBrowser(),page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.setRequestInterception(true);
  page.on('request',async r=>{const u=new URL(r.url());try{
   if(u.pathname==='/agentes/whatsapp')return r.respond({status:200,contentType:'text/html',body:renderWhatsAppPage()});
   if(u.pathname==='/portal-version.json')return r.respond({status:200,contentType:'application/json',body:JSON.stringify({version:'v833'})});
   if(u.pathname.startsWith('/api/agent/whatsapp/')){const a=u.pathname.split('/').pop();
    const body=a==='contacts'?[]:a==='chats'?chats:a==='messages'?[{id:'m1',direction:'received',text:'oi',stamp:Date.now()}]:{state:'ready',number:'18574218325'};
    return r.respond({status:200,contentType:'application/json',body:JSON.stringify(body)});}
   if(['/whatsapp-media-draft.js','/whatsapp-send-receipt.js'].includes(u.pathname))return r.respond({status:200,contentType:'text/javascript',body:await readFile(new URL('./public'+u.pathname,import.meta.url),'utf8')});
   return r.respond({status:200,contentType:u.pathname.endsWith('.css')?'text/css':'text/javascript',body:''});
  }catch{r.abort()}});
  await page.goto('https://example.test/agentes/whatsapp');
  await page.waitForSelector('.chat-row');
  const marker=await page.evaluate(()=>{const m=document.getElementById('portalVersionMarker');return{text:m?.textContent,visible:!!m&&getComputedStyle(m).display!=='none'}});
  assert.deepEqual(marker,{text:'v833',visible:true});
  const rows=await page.evaluate(()=>[...document.querySelectorAll('.chat-row')].map(b=>b.textContent));
  assert.equal(rows.filter(r=>r.includes('Contato 2')).length,1,'linha duplicada/sobreposta: '+rows.join('|'));
  // Gesto real do iPhone: toque longo (1,2s), leve movimento, sem click final,
  // com refresh da lista (5s) re-renderizando por baixo.
  for(const i of [2,3,4]){
   const box=await page.evaluate((n)=>{const b=document.querySelector(`[data-chat="1857555010${n}@c.us"]`);const r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}},i);
   await page.touchscreen.touchStart(box.x,box.y);
   await new Promise(r=>setTimeout(r,1200));
   await page.touchscreen.touchMove(box.x+18,box.y+10);
   await page.touchscreen.touchEnd();
   await page.waitForFunction((n)=>document.getElementById('app').classList.contains('chat-open')&&document.getElementById('name').textContent.includes('Contato '+n),{timeout:5000},i);
   await page.tap('#menu');
   await page.waitForFunction(()=>document.getElementById('app').classList.contains('show-list'));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('historico lento alem da primeira conversa: timeout, nova tentativa e carrega',async()=>{
 const browser=await launchBrowser(),page=await browser.newPage(),errors=[];let slowOnce=true;
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.setViewport({width:1280,height:800});
  await page.setRequestInterception(true);
  page.on('request',async r=>{const u=new URL(r.url());try{
   if(u.pathname==='/agentes/whatsapp')return r.respond({status:200,contentType:'text/html',body:renderWhatsAppPage()});
   if(u.pathname==='/portal-version.json')return r.respond({status:200,contentType:'application/json',body:JSON.stringify({version:'v833'})});
   if(u.pathname.startsWith('/api/agent/whatsapp/')){const a=u.pathname.split('/').pop();
    if(a==='messages'&&u.searchParams.get('chat')==='18575550102@c.us'&&slowOnce){slowOnce=false;await new Promise(res=>setTimeout(res,4000));}
    const body=a==='contacts'?[]:a==='chats'?chats:a==='messages'?[{id:'m9',direction:'received',text:'historico carregado',stamp:Date.now()}]:{state:'ready',number:'18574218325'};
    return r.respond({status:200,contentType:'application/json',body:JSON.stringify(body)});}
   if(['/whatsapp-media-draft.js','/whatsapp-send-receipt.js'].includes(u.pathname))return r.respond({status:200,contentType:'text/javascript',body:await readFile(new URL('./public'+u.pathname,import.meta.url),'utf8')});
   return r.respond({status:200,contentType:u.pathname.endsWith('.css')?'text/css':'text/javascript',body:''});
  }catch{r.abort()}});
  await page.goto('https://example.test/agentes/whatsapp');
  await page.waitForSelector('.chat-row');
  await page.evaluate(()=>{window.__affinityMsgTimeoutMs=800});
  await page.click('[data-chat="18575550102@c.us"]');
  await page.waitForFunction(()=>document.getElementById('messages').textContent.includes('historico carregado'),{timeout:8000});
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
