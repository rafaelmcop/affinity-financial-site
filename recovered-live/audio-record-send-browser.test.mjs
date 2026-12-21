import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {launchBrowser} from './test-support/browser.mjs';import {renderWhatsAppPage} from './worker/affinity-agent-whatsapp-portal.js';import {normalizeAudioMime} from './public/whatsapp-media-draft.js';

// O navegador grava voz com parametros no tipo (audio/webm;codecs=opus).
// O envio precisa sair com o tipo base, senao a ponte rejeita com o erro
// generico "Revise o telefone, a mensagem e o arquivo."
test('normalizeAudioMime strips codecs and maps aliases',()=>{
 assert.equal(normalizeAudioMime('audio/webm;codecs=opus','voz.webm'),'audio/webm');
 assert.equal(normalizeAudioMime('audio/ogg;codecs=opus','voz.ogg'),'audio/ogg');
 assert.equal(normalizeAudioMime('audio/mp4','voz.mp4'),'audio/mp4');
 assert.equal(normalizeAudioMime('audio/x-m4a','voz.m4a'),'audio/mp4');
 assert.equal(normalizeAudioMime('','voz.webm'),'audio/webm');
 assert.equal(normalizeAudioMime('application/octet-stream','audio.m4a'),'audio/mp4');
});

const mockRecorder=()=>{
 navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[ {stop(){}} ]});
 window.MediaRecorder=class{
  static isTypeSupported(t){return t==='audio/webm;codecs=opus';}
  constructor(stream,opts){this.mimeType=opts?.mimeType||'audio/webm';this.state='inactive';}
  start(){this.state='recording';}
  stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['fake-audio-bytes'],{type:this.mimeType})});this.onstop?.();}
 };
};

test('WhatsApp screen records voice and sends normalized audio mime',async()=>{
 const browser=await launchBrowser(),page=await browser.newPage(),errors=[];let sendBody=null;
 page.on('pageerror',e=>errors.push(e.message));
 await page.setRequestInterception(true);
 page.on('request',async r=>{const u=new URL(r.url());try{
  if(u.pathname==='/agentes/whatsapp')return r.respond({status:200,contentType:'text/html',body:renderWhatsAppPage()});
  if(u.pathname.startsWith('/api/agent/whatsapp/')){const a=u.pathname.split('/').pop();if(a==='send')sendBody=JSON.parse(r.postData()||'{}');const body=a==='contacts'?[]:a==='chats'?[{chat:'16175550100@c.us',label:'Contato de teste',phone:'16175550100'}]:a==='messages'?[]:a==='send'?{state:'sent'}:{state:'ready'};return r.respond({status:200,contentType:'application/json',body:JSON.stringify(body)});}
  if(['/whatsapp-media-draft.js','/whatsapp-send-receipt.js'].includes(u.pathname))return r.respond({status:200,contentType:'text/javascript',body:await readFile(new URL('./public'+u.pathname,import.meta.url),'utf8')});
  return r.respond({status:200,contentType:u.pathname.endsWith('.css')?'text/css':'text/javascript',body:''});
 }catch{r.abort()}});
 try{
  await page.goto('https://example.test/agentes/whatsapp');
  await page.waitForSelector('.chat-row');await page.click('.chat-row');
  await page.evaluate(mockRecorder);
  await page.click('#recordVoice');
  await page.waitForFunction(()=>document.getElementById('recordVoice').textContent.includes('Parar'));
  await page.click('#recordVoice');
  await page.waitForFunction(()=>document.getElementById('mediaStatus').textContent.includes('Pronto para enviar'));
  await page.click('#send');
  await page.waitForFunction(()=>document.getElementById('sendError').textContent.includes('confirmada'));
  assert.equal(sendBody.media.kind,'audio');
  assert.equal(sendBody.media.mime,'audio/webm');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});

test('message balloon records and sends voice; without a conversation it explains instead of doing nothing',async()=>{
 const browser=await launchBrowser(),page=await browser.newPage(),errors=[];let sendBody=null;
 page.on('pageerror',e=>errors.push(e.message));
 await page.setRequestInterception(true);
 page.on('request',async r=>{const u=new URL(r.url());try{
  if(u.pathname==='/agentes/dashboard')return r.respond({status:200,contentType:'text/html',body:'<!doctype html><html><head></head><body><h1>Inicio</h1><script src="/internal-messenger.js"></script></body></html>'});
  if(u.pathname==='/internal-messenger.js')return r.respond({status:200,contentType:'text/javascript',body:await readFile(new URL('./public/internal-messenger.js',import.meta.url),'utf8')});
  if(u.pathname.startsWith('/api/agent/whatsapp/')){const a=u.pathname.split('/').pop();if(a==='send')sendBody=JSON.parse(r.postData()||'{}');const body=a==='chats'?[{chat:'16175550100@c.us',label:'Contato de teste',count:0,stamp:1}]:a==='messages'?[]:a==='send'?{state:'sent'}:{state:'ready'};return r.respond({status:200,contentType:'application/json',body:JSON.stringify(body)});}
  if(u.pathname.startsWith('/api/'))return r.respond({status:200,contentType:'application/json',body:JSON.stringify({result:{data:{json:{self:'rafael@test',peers:[]}}}})});
  return r.respond({status:200,contentType:'text/javascript',body:''});
 }catch{r.abort()}});
 try{
  await page.goto('https://example.test/agentes/dashboard');
  await page.waitForSelector('.im-launch');await page.click('.im-launch');
  await page.waitForSelector('.im-wa-contacts button');
  await page.evaluate(mockRecorder);
  // Sem conversa selecionada: avisa, nao finge que gravou.
  await page.click('[data-record]');
  await page.waitForFunction(()=>document.querySelector('.im-status').textContent.includes('Selecione uma conversa'));
  await page.evaluate(()=>document.querySelector('.im-wa-contacts button').click());
  await page.click('[data-record]');
  await page.waitForFunction(()=>document.querySelector('.im-status').textContent.includes('Gravando'));
  await page.click('[data-record]');
  await page.waitForFunction(()=>window.__sent||document.querySelector('.im-status').textContent==='');
  assert.equal(sendBody.media.kind,'audio');
  assert.equal(sendBody.media.mime,'audio/webm');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
