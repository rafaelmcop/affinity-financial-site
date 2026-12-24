import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {launchBrowser} from './test-support/browser.mjs';import {renderWhatsAppPage} from './worker/affinity-agent-whatsapp-portal.js';

// Regressao Rafael 2026-12-23: home publica mostrando avatar/balao do portal
// (navegacao SPA a partir do portal) e tela principal do WhatsApp nao abrindo
// conversas no celular. Fixture com os assets reais do chrome, nao stubs.
const chats=[1,2,3].map(i=>({chat:`1857555010${i}@c.us`,label:`Contato ${i}`,phone:`+1857555010${i}`,archived:false,isGroup:false,stamp:4-i,count:1}));
const inject=`<script src="/portal-mobile.js?v=1" defer></script><script src="/portal-notifications.js?v=6" defer></script><script src="/internal-messenger.js?v=20261223-home1" defer></script><script src="/agent-unified-menu.js?v=20261223-home1" defer></script><script src="/portal-chrome-watchdog.js?v=20261223-home1" defer></script>`;

test('mobile: abre 3 conversas seguidas e chrome do portal some na home publica',async()=>{
 const browser=await launchBrowser(),page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.setRequestInterception(true);
  page.on('request',async r=>{const u=new URL(r.url());try{
   if(u.pathname==='/agentes/whatsapp')return r.respond({status:200,contentType:'text/html',body:renderWhatsAppPage().replace('</head>',inject+'</head>')});
   if(u.pathname.startsWith('/api/agent/whatsapp/')){const a=u.pathname.split('/').pop();
    const body=a==='contacts'?[]:a==='chats'?chats:a==='messages'?[{id:'m1',direction:'received',text:'oi',stamp:Date.now()}]:{state:'ready',number:'18574218325'};
    return r.respond({status:200,contentType:'application/json',body:JSON.stringify(body)});}
   if(u.pathname.startsWith('/api/'))return r.respond({status:200,contentType:'application/json',body:JSON.stringify({result:{data:{json:{}}}})});
   try{return r.respond({status:200,contentType:u.pathname.endsWith('.css')?'text/css':'text/javascript',body:await readFile(new URL('./public'+u.pathname,import.meta.url))});}
   catch{return r.respond({status:404,contentType:'text/plain',body:''});}
  }catch{r.abort()}});
  await page.goto('https://example.test/agentes/whatsapp');
  await page.waitForSelector('.chat-row');
  await new Promise(r=>setTimeout(r,2000));
  for(const chat of chats.map(c=>c.chat)){
   await page.tap(`[data-chat="${chat}"]`);
   await page.waitForFunction(()=>document.getElementById('app').classList.contains('chat-open')&&getComputedStyle(document.querySelector('.chat')).display!=='none'&&getComputedStyle(document.querySelector('.contacts')).display==='none');
   await page.tap('#menu');
   await page.waitForFunction(()=>document.getElementById('app').classList.contains('show-list'));
  }
  // SPA para a home publica: avatar, menu e balao do portal somem.
  await page.evaluate(()=>history.pushState({},'','/'));
  await new Promise(r=>setTimeout(r,2000));
  const home=await page.evaluate(()=>[...document.querySelectorAll('[data-affinity-messenger],.agent-account-menu,.agent-unified-side,#portal-notifications')].map(el=>getComputedStyle(el).display));
  assert.ok(home.length>=2&&home.every(d=>d==='none'),'chrome visivel na home: '+home.join(','));
  // De volta ao portal: chrome reaparece.
  await page.evaluate(()=>history.pushState({},'','/agentes/whatsapp'));
  await new Promise(r=>setTimeout(r,2000));
  const portal=await page.evaluate(()=>getComputedStyle(document.querySelector('[data-affinity-messenger]')).display);
  assert.notEqual(portal,'none');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
