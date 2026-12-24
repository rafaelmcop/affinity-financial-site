import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {launchBrowser} from './test-support/browser.mjs';import {renderWhatsAppPage} from './worker/affinity-agent-whatsapp-portal.js';

const chats=[
 {chat:'17745550101@c.us',label:'Douglas Teste',phone:'+17745550101',archived:false,isGroup:false,stamp:3,count:1},
 {chat:'18576151921@c.us',label:'Outro Contato',phone:'+18576151921',archived:false,isGroup:false,stamp:2,count:0},
 {chat:'123456789@g.us',label:'Grupo Arquivado',archived:true,isGroup:true,stamp:1,count:6880},
];
async function fixture(){
 const browser=await launchBrowser(),page=await browser.newPage(),errors=[],sends=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.setRequestInterception(true);
 page.on('request',async r=>{const u=new URL(r.url());try{
  if(u.pathname==='/agentes/whatsapp')return r.respond({status:200,contentType:'text/html',body:renderWhatsAppPage()});
  if(u.pathname.startsWith('/api/agent/whatsapp/')){const action=u.pathname.split('/').pop();
   if(action==='send')sends.push(JSON.parse(r.postData()||'{}'));
   const body=action==='contacts'?[]:action==='chats'?chats:action==='messages'?[{id:'m1',direction:'received',text:'oi',stamp:Date.now()}]:action==='send'?{state:'sent'}:{state:'ready',number:'18574218325'};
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
