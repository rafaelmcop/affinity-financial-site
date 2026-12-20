import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {launchBrowser} from './test-support/browser.mjs';

const pub=new URL('./public/',import.meta.url);
async function fixture(path,{width=390,height=844,chatStatus=200}={}){
 const browser=await launchBrowser(),page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setViewport({width,height,isMobile:width<700,hasTouch:width<700});
 await page.setRequestInterception(true);
 page.on('request',async r=>{const u=new URL(r.url());try{
  if(u.pathname===path){
   const body=path.startsWith('/assistentes/')
    ?await readFile(new URL('assistant-portal.html',pub),'utf8')
    :`<!doctype html><html data-agent-theme="light"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/portal-mobile.css"><script src="/internal-messenger.js" defer></script><script src="/agent-unified-menu.js" defer></script></head><body><aside class="side"></aside><main class="main"><h1>Início</h1><h2>Agenda da semana</h2></main></body></html>`;
   return r.respond({status:200,contentType:'text/html',body});}
  if(u.pathname.includes('onboarding/status'))return r.respond({status:200,contentType:'application/json',body:JSON.stringify({completed:true,email:'rafael@test'})});
  if(u.pathname==='/api/assistants/me')return r.respond({status:200,contentType:'application/json',body:JSON.stringify({name:'Rafael',owner:'rafael@test',links:[{owner:'rafael@test',name:'Rafael'}],permissions:{policies:['view']},catalog:[],calendarLinked:true})});
  if(u.pathname==='/api/assistants/chat')return r.respond({status:chatStatus,contentType:'application/json',body:JSON.stringify(chatStatus===200?{self:{email:'rafael@test'},peers:[],messages:[]}:{error:'Sessão expirada'})});
  if(u.pathname.startsWith('/api/'))return r.respond({status:200,contentType:'application/json',body:JSON.stringify({result:{data:{json:{currentEmail:'rafael@test',name:'Rafael',users:[],conversations:[]}}}})});
  if(u.pathname.endsWith('.js')||u.pathname.endsWith('.css')){
   try{return r.respond({status:200,contentType:u.pathname.endsWith('.css')?'text/css':'text/javascript',body:await readFile(new URL('.'+u.pathname,pub),'utf8')});}
   catch{return r.respond({status:200,contentType:'text/javascript',body:''});}}
  return r.respond({status:200,contentType:'text/plain',body:''});
 }catch{r.abort()}});
 await page.goto('https://example.test'+path);
 await new Promise(r=>setTimeout(r,2500));
 return{browser,page,errors};
}
const visible=(page,sel)=>page.evaluate(s=>{const el=document.querySelector(s);if(!el)return false;const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0;},sel);

test('mobile agente: cabecalho/menu e balao de mensagens visiveis, menu e abas abrem',async()=>{
 const f=await fixture('/agentes/dashboard');try{
  assert.equal(await visible(f.page,'.agent-menu-toggle'),true,'menu ☰ visível');
  assert.equal(await visible(f.page,'.agent-company-logo'),true,'logo visível');
  assert.equal(await visible(f.page,'.im-launch'),true,'balão de mensagens visível');
  assert.equal(await f.page.evaluate(()=>!!document.querySelector('.agent-mobile-whatsapp')),false,'sem pílula WhatsApp no topo');
  await f.page.evaluate(()=>document.querySelector('.agent-menu-toggle').click());
  await f.page.waitForFunction(()=>document.querySelector('aside.side').classList.contains('menu-open'));
  await f.page.evaluate(()=>document.querySelector('.agent-menu-toggle').click());
  await f.page.waitForFunction(()=>!document.querySelector('aside.side').classList.contains('menu-open'));
  await f.page.evaluate(()=>document.querySelector('.im-launch').click());
  await f.page.waitForFunction(()=>!document.querySelector('.im-panel').hidden);
  const tabs=await f.page.evaluate(()=>[...document.querySelectorAll('[data-tab]')].map(b=>b.textContent.trim()));
  assert.ok(tabs.some(t=>t.includes('Equipe'))&&tabs.some(t=>t.includes('WhatsApp')),'abas Equipe/WhatsApp');
  assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});

test('desktop agente: menu lateral e balao visiveis',async()=>{
 const f=await fixture('/agentes/dashboard',{width:1280,height:800});try{
  assert.equal(await visible(f.page,'aside.agent-unified-side'),true);
  assert.equal(await visible(f.page,'.im-launch'),true);
  assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});

test('mobile assistente: cabecalho/menu e balao visiveis mesmo com sessao de chat recusada',async()=>{
 const f=await fixture('/assistentes/dashboard',{chatStatus:403});try{
  assert.equal(await visible(f.page,'header'),true,'cabeçalho visível');
  assert.equal(await visible(f.page,'aside'),true,'menu visível');
  assert.equal(await visible(f.page,'.im-launch'),true,'balão não some com 403');
  assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});
