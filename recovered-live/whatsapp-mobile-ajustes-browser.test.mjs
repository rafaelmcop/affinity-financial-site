import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {launchBrowser} from './test-support/browser.mjs';import {renderWhatsAppPage} from './worker/affinity-agent-whatsapp-portal.js';

const chats=[
 {chat:'17745550101@c.us',label:'Douglas Teste',phone:'+17745550101',archived:false,isGroup:false,stamp:3,count:1},
 {chat:'18576151921@c.us',label:'Outro Contato',phone:'+18576151921',archived:false,isGroup:false,stamp:2,count:0},
 {chat:'123456789@g.us',label:'Grupo Arquivado',archived:true,isGroup:true,stamp:1,count:6880},
];
async function fixture(messagesByChat=null,delayMs=0){
 const browser=await launchBrowser(),page=await browser.newPage(),errors=[],sends=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.setRequestInterception(true);
 page.on('request',async r=>{const u=new URL(r.url());try{
  if(u.pathname==='/agentes/whatsapp')return r.respond({status:200,contentType:'text/html',body:renderWhatsAppPage()});
  if(u.pathname.startsWith('/api/agent/whatsapp/')){const action=u.pathname.split('/').pop();
   if(action==='send')sends.push(JSON.parse(r.postData()||'{}'));
   if(action==='messages'&&delayMs)await new Promise(res=>setTimeout(res,delayMs));
   const body=action==='contacts'?[]:action==='chats'?chats:action==='messages'?(messagesByChat?.[u.searchParams.get('chat')]||[{id:'m1',direction:'received',text:'oi',stamp:Date.now()}]):action==='send'?{state:'sent'}:{state:'ready',number:'18574218325'};
   return r.respond({status:200,contentType:'application/json',body:JSON.stringify(body)});}
  if(['/whatsapp-media-draft.js','/whatsapp-send-receipt.js'].includes(u.pathname))return r.respond({status:200,contentType:'text/javascript',body:await readFile(new URL('./public'+u.pathname,import.meta.url),'utf8')});
  return r.respond({status:200,contentType:u.pathname.endsWith('.css')?'text/css':'text/javascript',body:''});
 }catch{r.abort()}});
 await page.goto('https://example.test/agentes/whatsapp');
 await page.waitForSelector('.chat-row');
 return{browser,page,errors,sends};
}
const state=page=>page.evaluate(()=>({showList:document.getElementById('app').classList.contains('show-list'),name:document.getElementById('name').textContent,rows:[...document.querySelectorAll('.chat-row')].map(b=>b.textContent)}));

test('mobile: trocar de conversa A -> lista -> B -> lista -> A abre a conversa visivel',async()=>{
 const f=await fixture();try{
  // Arquivada nao aparece na lista principal (Conversas).
  let s=await state(f.page);assert.equal(s.showList,true);assert.ok(!s.rows.some(r=>r.includes('Grupo Arquivado')));
  await f.page.tap('[data-chat="17745550101@c.us"]');
  await f.page.waitForFunction(()=>!document.getElementById('app').classList.contains('show-list'));
  s=await state(f.page);assert.match(s.name,/Douglas/);
  await f.page.tap('#menu');
  await f.page.waitForFunction(()=>document.getElementById('app').classList.contains('show-list'));
  await f.page.tap('[data-chat="18576151921@c.us"]');
  await f.page.waitForFunction(()=>!document.getElementById('app').classList.contains('show-list'));
  s=await state(f.page);assert.match(s.name,/Outro|857/);
  await f.page.tap('#menu');
  await f.page.waitForFunction(()=>document.getElementById('app').classList.contains('show-list'));
  await f.page.tap('[data-chat="17745550101@c.us"]');
  await f.page.waitForFunction(()=>!document.getElementById('app').classList.contains('show-list'));
  s=await state(f.page);assert.match(s.name,/Douglas/);
  // Arquivadas: so no filtro Arquivadas.
  await f.page.tap('#menu');
  await f.page.select('#chatScope','archived');
  await f.page.waitForFunction(()=>[...document.querySelectorAll('.chat-row')].some(b=>b.textContent.includes('Grupo Arquivado')));
  await f.page.select('#chatScope','all');
  await f.page.waitForFunction(()=>![...document.querySelectorAll('.chat-row')].some(b=>b.textContent.includes('Grupo Arquivado')));
  assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});

test('mobile: foto grande de celular e reduzida e enviada como JPEG',async()=>{
 const f=await fixture();try{
  await f.page.tap('[data-chat="17745550101@c.us"]');
  await f.page.waitForFunction(()=>!document.getElementById('app').classList.contains('show-list'));
  // Gera uma foto grande (>8 MB em PNG com ruido) como a de um celular.
  const size=await f.page.evaluate(async()=>{
   const canvas=document.createElement('canvas');canvas.width=2400;canvas.height=2400;
   const ctx=canvas.getContext('2d'),img=ctx.createImageData(2400,2400);
   for(let i=0;i<img.data.length;i+=4){img.data[i]=Math.random()*255;img.data[i+1]=Math.random()*255;img.data[i+2]=Math.random()*255;img.data[i+3]=255;}
   ctx.putImageData(img,0,0);
   const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
   const data=new DataTransfer();data.items.add(new File([blob],'IMG_0001.png',{type:'image/png'}));
   const input=document.getElementById('mediaImage');input.files=data.files;input.dispatchEvent(new Event('change'));
   return blob.size;
  });
  assert.ok(size>8000000,'foto de teste deveria passar de 8 MB: '+size);
  await f.page.waitForFunction(()=>document.getElementById('mediaStatus').textContent.includes('Pronto para enviar'),{timeout:30000});
  assert.match(await f.page.$eval('#mediaLabel',e=>e.textContent),/IMG_0001\.jpg/);
  await f.page.click('#send');
  await f.page.waitForFunction(()=>document.getElementById('sendError').textContent.includes('enviada'));
  assert.equal(f.sends.length,1);
  assert.equal(f.sends[0].media.mime,'image/jpeg');
  assert.ok(f.sends[0].media.data.length<11000000);
  assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});

test('mobile: conversa filtrada abre no pointerup mesmo sem click, e Nova conversa invalida avisa',async()=>{
 const f=await fixture();try{
  // Busca filtrada + toque cujo click se perde (lista re-renderiza entre toque e click):
  // o pointerup ja abre a conversa.
  await f.page.type('#filter','Douglas');
  await f.page.waitForSelector('[data-chat="17745550101@c.us"]');
  await f.page.evaluate(()=>{
   const b=document.querySelector('[data-chat="17745550101@c.us"]'),r=b.getBoundingClientRect();
   const opts={bubbles:true,clientX:r.left+20,clientY:r.top+20,pointerId:1};
   b.dispatchEvent(new PointerEvent('pointerdown',opts));
   b.dispatchEvent(new PointerEvent('pointerup',opts));
  });
  await f.page.waitForFunction(()=>!document.getElementById('app').classList.contains('show-list'));
  let s=await state(f.page);assert.match(s.name,/Douglas/);
  // Caixa de mensagem presente na conversa aberta.
  assert.equal(await f.page.$eval('#text',e=>getComputedStyle(e).display!=='none'),true);
  // Volta pra lista e troca de conversa normalmente.
  await f.page.tap('#menu');
  await f.page.evaluate(()=>{const el=document.getElementById('filter');el.value='';el.dispatchEvent(new Event('input'))});
  await f.page.waitForSelector('[data-chat="18576151921@c.us"]');
  await f.page.tap('[data-chat="18576151921@c.us"]');
  await f.page.waitForFunction(()=>!document.getElementById('app').classList.contains('show-list'));
  s=await state(f.page);assert.match(s.name,/Outro|857/);
  // Nova conversa com telefone invalido: erro visivel, nao volta pra lista em silencio.
  await f.page.tap('#menu');
  await f.page.tap('#newChat');
  await f.page.type('#manual','123');
  await f.page.tap('#openManual');
  await f.page.waitForFunction(()=>document.getElementById('newError').style.display==='block');
  assert.equal(await f.page.$eval('#newModal',e=>e.hidden),false);
  assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});


// Reteste Rafael 2026-12-23 (video): a primeira conversa abre, as outras so
// escurecem. O gesto precisa abrir mesmo se o iOS cancelar o pointerup/click
// e a lista nao pode trocar o no da linha sob o dedo. Trocar de conversa
// mostra so as mensagens dela, com cache ao voltar.
test('mobile: varias conversas seguidas abrem, inclusive com gesto cancelado, sem misturar mensagens',async()=>{
 const msgs={
  '17745550101@c.us':[{id:'a1',direction:'sent',text:'mensagem da conversa A',stamp:1700000000}],
  '18576151921@c.us':[{id:'b1',direction:'received',text:'mensagem da conversa B',stamp:1700000001}],
 };
 const f=await fixture(msgs,400);try{
  // No da linha e reaproveitado entre renderizacoes (nunca trocado sob o dedo).
  const sameNode=await f.page.evaluate(async()=>{
   const before=document.querySelector('[data-chat="18576151921@c.us"]');
   const filter=document.getElementById('filter');
   filter.value='Outro';filter.dispatchEvent(new Event('input'));
   filter.value='';filter.dispatchEvent(new Event('input'));
   return document.querySelector('[data-chat="18576151921@c.us"]')===before;
  });
  assert.equal(sameNode,true);
  await f.page.tap('[data-chat="17745550101@c.us"]');
  await f.page.waitForFunction(()=>document.getElementById('messages').textContent.includes('mensagem da conversa A'));
  await f.page.tap('#menu');
  await f.page.waitForFunction(()=>document.getElementById('app').classList.contains('show-list'));
  // Gesto cujo pointerup/click o iOS cancela (pointercancel com pouco movimento): abre mesmo assim.
  await f.page.evaluate(()=>{
   const b=document.querySelector('[data-chat="18576151921@c.us"]'),r=b.getBoundingClientRect();
   const opts={bubbles:true,clientX:r.left+30,clientY:r.top+20,pointerId:7};
   b.dispatchEvent(new PointerEvent('pointerdown',opts));
   b.dispatchEvent(new PointerEvent('pointercancel',{...opts,clientX:r.left+36,clientY:r.top+24}));
  });
  await f.page.waitForFunction(()=>!document.getElementById('app').classList.contains('show-list'));
  // Enquanto carrega, nunca mostra a mensagem da conversa anterior.
  assert.ok(!(await f.page.$eval('#messages',e=>e.textContent)).includes('conversa A'));
  await f.page.waitForFunction(()=>document.getElementById('messages').textContent.includes('mensagem da conversa B'));
  assert.ok(!(await f.page.$eval('#messages',e=>e.textContent)).includes('conversa A'));
  // Voltar pra A: cache mostra na hora, sem esperar a rede lenta.
  await f.page.tap('#menu');
  await f.page.tap('[data-chat="17745550101@c.us"]');
  await f.page.waitForFunction(()=>document.getElementById('messages').textContent.includes('mensagem da conversa A'),{timeout:300});
  assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});

// Balao (reteste Rafael 2026-12-23): trocar de conversa nao pode mostrar as
// mensagens da anterior nem ficar em branco esperando o polling de 15s.
test('balao: trocar de conversa limpa na hora e carrega direto, sem misturar',async()=>{
 const {launchBrowser}=await import('./test-support/browser.mjs');
 const browser=await launchBrowser(),page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const chats=[
  {chat:'17745550101@c.us',label:'Conversa A',phone:'+17745550101',count:0,stamp:2},
  {chat:'18576151921@c.us',label:'Conversa B',phone:'+18576151921',count:0,stamp:1},
 ];
 const msgs={
  '17745550101@c.us':[{direction:'sent',body:'mensagem da conversa A',stamp:1700000000,ack:3}],
  '18576151921@c.us':[{direction:'received',body:'mensagem da conversa B',stamp:1700000001}],
 };
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.setRequestInterception(true);
 page.on('request',async r=>{const u=new URL(r.url());try{
  if(u.pathname==='/agentes/dashboard')return r.respond({status:200,contentType:'text/html',body:'<!doctype html><html><head></head><body><h1>Inicio</h1><script src="/internal-messenger.js"></script></body></html>'});
  if(u.pathname==='/internal-messenger.js')return r.respond({status:200,contentType:'text/javascript',body:await readFile(new URL('./public/internal-messenger.js',import.meta.url),'utf8')});
  if(u.pathname.startsWith('/api/agent/whatsapp/')){const a=u.pathname.split('/').pop();
   if(a==='messages')await new Promise(res=>setTimeout(res,500));
   const body=a==='chats'?chats:a==='contacts'?[]:a==='messages'?(msgs[u.searchParams.get('chat')]||[]):{state:'ready'};
   return r.respond({status:200,contentType:'application/json',body:JSON.stringify(body)});}
  if(u.pathname.startsWith('/api/'))return r.respond({status:200,contentType:'application/json',body:JSON.stringify({result:{data:{json:{currentEmail:'rafael@test',users:[],conversations:[]}}}})});
  return r.respond({status:200,contentType:'text/javascript',body:''});
 }catch{r.abort()}});
 try{
  await page.goto('https://example.test/agentes/dashboard');
  await page.waitForSelector('.im-launch');await page.tap('.im-launch');
  await page.waitForSelector('[data-chat="17745550101@c.us"]');
  await page.evaluate(()=>document.querySelector('[data-chat="17745550101@c.us"]').click());
  await page.waitForFunction(()=>document.querySelector('[data-messages]').textContent.includes('mensagem da conversa A'));
  await page.evaluate(()=>document.querySelector('.im-person').click());
  await page.evaluate(()=>document.querySelector('[data-chat="18576151921@c.us"]').click());
  // Imediatamente apos trocar: nada da conversa A, e sim o aviso de carregando.
  const during=await page.$eval('[data-messages]',e=>e.textContent);
  assert.ok(!during.includes('conversa A'),during);
  assert.match(during,/Carregando conversa/);
  // Carrega direto (sem esperar polling de 15s): B aparece em ~1s.
  await page.waitForFunction(()=>document.querySelector('[data-messages]').textContent.includes('mensagem da conversa B'),{timeout:3000});
  assert.ok(!(await page.$eval('[data-messages]',e=>e.textContent)).includes('conversa A'));
  // Voltar pra A usa cache: aparece na hora mesmo com rede lenta.
  await page.evaluate(()=>document.querySelector('.im-person').click());
  await page.evaluate(()=>document.querySelector('[data-chat="17745550101@c.us"]').click());
  await page.waitForFunction(()=>document.querySelector('[data-messages]').textContent.includes('mensagem da conversa A'),{timeout:300});
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

// Reteste Rafael 2026-12-23 noite (video 2): balao ok, tela principal so a
// primeira conversa abre; Bruna/Beatriz/Danilo so escurecem. Toque longo /
// com leve movimento no iOS cancela o click: abrir no fim do toque se o dedo
// ainda esta sobre a mesma linha, sem limite de tempo. Historico com
// audio/imagem (e midia quebrada) nao pode impedir a abertura.
test('mobile tela principal: toque longo sem click abre conversa com audio/imagem',async()=>{
 const msgs={
  '17745550101@c.us':[{id:'t1',direction:'sent',text:'so texto',stamp:1700000000,ack:3}],
  '18576151921@c.us':[
   {id:'a1',direction:'received',type:'audio',media:{kind:'audio',mime:'audio/ogg'},stamp:1700000001},
   {id:'i1',direction:'received',type:'image',media:{kind:'image',mime:'image/jpeg',url:'/gone.jpg'},stamp:1700000002},
   {id:'x1',direction:'received',type:'image',media:null,stamp:1700000003},
  ],
 };
 const f=await fixture(msgs);try{
  // Toque longo (1,2s) com leve movimento dentro da linha, sem click no fim.
  await f.page.evaluate(async()=>{
   const b=document.querySelector('[data-chat="18576151921@c.us"]'),r=b.getBoundingClientRect();
   const x=r.left+40,y=r.top+r.height/2;
   b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:x,clientY:y,pointerId:9}));
   await new Promise(res=>setTimeout(res,1200));
   document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:x+45,clientY:y+10,pointerId:9}));
  });
  await f.page.waitForFunction(()=>!document.getElementById('app').classList.contains('show-list'),{timeout:3000});
  let s=await state(f.page);assert.match(s.name,/Outro|857/);
  await f.page.waitForFunction(()=>document.querySelectorAll('#messages [data-message-id]').length>=3,{timeout:3000});
  // Volta e abre a de texto, depois grupo pelo filtro de grupos nao e exigido aqui.
  await f.page.tap('#menu');
  await f.page.tap('[data-chat="17745550101@c.us"]');
  await f.page.waitForFunction(()=>document.getElementById('messages').textContent.includes('so texto'));
  assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});
