import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {launchBrowser} from './test-support/browser.mjs';
async function fixture({width=1400,deep=false,fail=false,unread=false,moduleFailure=false,markFailure=false,html=false,fullShell=false,messageFailure=false,detailsDelay=0}={}){const browser=await launchBrowser(),page=await browser.newPage(),calls=[],errors=[];let items=[1,2,3].map(id=>({id,subject:'Mensagem '+id,...(html?{htmlBody:'<p>Mensagem HTML de teste</p>'}:{}),body:('Conteúdo de demonstração '+id+'. ').repeat(90),fromEmail:'sender'+id+'@example.invalid',toEmail:'agent@example.invalid',direction:'received',sentAt:'2026-12-04T12:00:00Z',readAt:unread?null:'2026-12-04T12:05:00Z'}));await page.setViewport({width,height:820,isMobile:width<600,hasTouch:width<600});page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);page.on('request',async r=>{try{const u=new URL(r.url());if(u.origin!=='https://www.affinityfc.org')return void r.abort();if(u.pathname.startsWith('/api/trpc/')){const method=u.pathname.split('/').pop(),input=r.method()==='POST'?JSON.parse(r.postData()).json:JSON.parse(u.searchParams.get('input')||'{"json":{}}').json;calls.push({method,input});let value={success:true};if(method==='auth.me')value={name:'Agente de teste',email:'agent@example.invalid',accountType:'both'};else if(method==='agent.mailboxClients')value=[];else if(method==='agent.mailboxFolders')value={folders:[],trash:3-items.length};else if(method==='agent.mailbox')value={items:items.map(x=>({...x})),unread:items.filter(x=>!x.readAt).length};else if(method==='agent.mailboxMessage'){if(detailsDelay)await new Promise(resolve=>setTimeout(resolve,detailsDelay));if(messageFailure)return void r.respond({status:503,contentType:'application/json',body:JSON.stringify({error:{json:{message:'Falha simulada ao obter detalhes'}}})});value=items.find(x=>x.id===Number(input.id));}else if(method==='agent.markMailboxRead'){if(markFailure)return void r.respond({status:503,contentType:'application/json',body:JSON.stringify({error:{json:{message:'Falha simulada ao marcar'}}})});const item=items.find(x=>x.id===input.id);if(item)item.readAt='2026-12-04T12:06:00Z';}else if(method==='agent.deleteMailboxEmail'){if(fail)return void r.respond({status:503,contentType:'application/json',body:JSON.stringify({error:{json:{message:'Falha simulada na exclusão'}}})});items=items.filter(x=>x.id!==input.id);}return void r.respond({status:200,contentType:'application/json',body:JSON.stringify({result:{data:{json:value}}})});}if(moduleFailure&&u.pathname==='/email-attachment-links.js')return void r.respond({status:503,body:'Indisponível'});const file=u.pathname==='/agentes/email'?'agent-email.html':u.pathname.slice(1);let content=await readFile(new URL('./public/'+file,import.meta.url),'utf8');if(file==='agent-email.html'&&fullShell)content=content.replace('</head>',['portal-mobile.js','portal-ai.js','portal-notifications.js','agent-team-reply-notices.js','portal-home-notices.js','internal-messenger.js','five-rings-background.js','five-rings-settings-link.js','user-access-menu.js','agent-upline-required.js','portal-whatsapp-controls.js','portal-business.js','email-setup-reminder.js','agent-unified-menu.js'].map(src=>'<script src="/'+src+'" defer></script>').join('')+'<script type="module" src="/portal-interactions.js"></script><link rel="stylesheet" href="/portal-typography.css"></head>');if(file==='agent-email.html')content=content.replace('<html lang=','<html data-agent-theme="light" lang=').replace('</head>','<link rel="stylesheet" href="/agent-theme.css"><link rel="stylesheet" href="/portal-navigation.css"><link rel="stylesheet" href="/portal-mobile.css"></head>').replace(/<script[^>]*agent-unified-menu[^>]*><\/script>/g,match=>fullShell?match:'');return void r.respond({status:200,contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html',body:content});}catch{void r.respond({status:404,body:''});}});page.on('dialog',dialog=>dialog.accept());await page.goto('https://www.affinityfc.org/agentes/email'+(deep?'?messageId=2':''));await page.waitForSelector('#delete-message');await page.evaluate(()=>{window.mailboxPageSentinel='unchanged';});return {browser,page,calls,errors};}
test('deletion advances in place to the next message, including deep links, without reloading the mailbox',async()=>{for(const width of [390,1400]){const f=await fixture({width,deep:true,unread:true});try{if(process.env.MAIL_WORKSPACE_SCREENSHOTS)await f.page.screenshot({path:process.env.MAIL_WORKSPACE_SCREENSHOTS+'-'+width+'.png'});const loads=f.calls.filter(x=>x.method==='agent.mailbox').length;await f.page.click('#delete-message');await f.page.waitForFunction(()=>document.querySelector('.mail-reader-header h2')?.textContent==='Mensagem 3');assert.equal(new URL(f.page.url()).searchParams.get('messageId'),'3');assert.equal(await f.page.evaluate(()=>window.mailboxPageSentinel),'unchanged');assert.equal(await f.page.$$('.email-row[data-id="2"]').then(x=>x.length),0);assert.equal(f.calls.filter(x=>x.method==='agent.mailbox').length,loads);assert.equal(await f.page.$eval('.mail-envelope',e=>e.open),false);assert(await f.page.$eval('.mail-reader-scroll',e=>e.clientHeight>400));assert.equal(await f.page.$eval('h1',e=>e.textContent),'E-mail');await f.page.click('.mail-envelope summary');assert((await f.page.$eval('.mail-envelope-content',e=>e.textContent)).includes('sender3@example.invalid'));await f.page.click('#delete-message');await f.page.waitForFunction(()=>document.querySelector('.mail-reader-header h2')?.textContent==='Mensagem 1');await f.page.click('#delete-message');await f.page.waitForFunction(()=>document.querySelector('#detail').textContent.includes('Nenhuma mensagem restante'));assert.equal(await f.page.$$('.email-row').then(x=>x.length),0);assert.equal(new URL(f.page.url()).searchParams.has('messageId'),false);assert.deepEqual(f.errors,[]);}finally{await f.browser.close();}}});
test('a failed deletion keeps the current message and list available',async()=>{const f=await fixture({fail:true});try{await f.page.click('#delete-message');await f.page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Falha simulada'));assert.equal(await f.page.$eval('.mail-reader-header h2',e=>e.textContent),'Mensagem 1');assert.equal(await f.page.$$('.email-row').then(x=>x.length),3);assert.equal(await f.page.$eval('#delete-message',e=>e.disabled),false);assert.deepEqual(f.errors,[]);}finally{await f.browser.close();}});

test('the portal menu collapses inside email without navigating or losing the selected message',async()=>{const f=await fixture();try{const before=await f.page.$eval('.mail-main',e=>e.getBoundingClientRect().x),reads=f.calls.filter(x=>x.method==='agent.mailbox').length;await f.page.locator('#mail-portal-toggle').click();await f.page.waitForFunction(()=>document.documentElement.classList.contains('mail-portal-collapsed'));assert((await f.page.$eval('.mail-main',e=>e.getBoundingClientRect().x))<before);assert.equal(await f.page.$eval('.mail-reader-header h2',e=>e.textContent),'Mensagem 1');assert.equal(f.calls.filter(x=>x.method==='agent.mailbox').length,reads);await f.page.locator('#mail-portal-toggle').click();await f.page.waitForFunction(()=>!document.documentElement.classList.contains('mail-portal-collapsed'));assert.equal(await f.page.$eval('#mail-portal-toggle',e=>e.getAttribute('aria-expanded')),'true');assert.deepEqual(f.errors,[]);}finally{await f.browser.close();}});

test('mail reader remains visible when attachment modules or read receipts fail',async()=>{
 for(const options of [{moduleFailure:true},{markFailure:true},{moduleFailure:true,markFailure:true,html:true}]){
  const f=await fixture({...options,unread:true});try{
   assert.equal(await f.page.$eval('.mail-reader-header h2',n=>n.textContent),'Mensagem 1');
   if(options.html){await f.page.waitForFunction(()=>document.querySelector('#email-frame')?.contentWindow);assert(await f.page.$('#email-frame'));}else assert.match(await f.page.$eval('.mail-message-content',n=>n.textContent),/Conteúdo de demonstração 1/);
   await f.page.waitForFunction(()=>document.querySelector('#notice').textContent.length>0);
   assert.equal(await f.page.$eval('.mail-reader-scroll',n=>n.clientHeight>0),true);assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
 }
});

test('complete portal shell keeps the mailbox reader visible with the portal menu collapsed',async()=>{
 const f=await fixture({fullShell:true,html:true});try{
  await f.page.locator('#mail-portal-toggle').click();await f.page.waitForFunction(()=>document.documentElement.classList.contains('mail-portal-collapsed'));
  assert(await f.page.$eval('.mail-reader-header',n=>{const r=n.getBoundingClientRect(),point=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.height>0&&r.y>=0&&r.x>=0&&n.contains(point);}));
  if(process.env.MAIL_WORKSPACE_SCREENSHOTS)await f.page.screenshot({path:process.env.MAIL_WORKSPACE_SCREENSHOTS+'-full-shell.png'});
 }finally{await f.browser.close();}
});
test('the saved email text opens even if the details endpoint fails',async()=>{
 const f=await fixture({messageFailure:true});try{
  assert.match(await f.page.$eval('.mail-message-content',n=>n.textContent),/Conteúdo de demonstração 1/);
  await f.page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('O texto salvo está aberto'));
  await f.page.click('.email-row[data-id="2"]');await f.page.waitForFunction(()=>document.querySelector('.mail-reader-header h2').textContent==='Mensagem 2');
  assert.match(await f.page.$eval('.mail-message-content',n=>n.textContent),/Conteúdo de demonstração 2/);assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});

test('late formatting preserves the same reply and delete controls',async()=>{
 const f=await fixture({detailsDelay:500,unread:true});try{
  const button=await f.page.$('#delete-message'),row=await f.page.$('.email-row[data-id="1"]');assert.match(await f.page.$eval('.mail-message-content',n=>n.textContent),/Conteúdo de demonstração 1/);
  await f.page.waitForSelector('.email-row[data-id="1"]:not(.unread)');
  assert(await button.evaluate(n=>n.isConnected&&n===document.getElementById('delete-message')));assert(await row.evaluate(n=>n.isConnected&&n===document.querySelector('.email-row[data-id="1"]')));
  await f.page.locator('#delete-message').click();await f.page.waitForFunction(()=>document.querySelector('.mail-reader-header h2')?.textContent==='Mensagem 2');assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});

test('retiring the legacy edge stylesheet restores the actual blank-reader failure',async()=>{
 const f=await fixture({fullShell:true,html:true});try{
  // Exact legacy edge selector observed in the authenticated Safari inspector.
  const legacy=await f.page.addStyleTag({content:'#detail>div:not(.meta):not(.email-frame):not(.muted),#detail>form{display:none!important}'});
  assert.equal(await f.page.$eval('.mail-reader-scroll',n=>getComputedStyle(n).display),'none');
  assert.equal(await f.page.$eval('.mail-reader-actions',n=>getComputedStyle(n).display),'none');
  await legacy.evaluate(n=>n.remove());
  for(const id of [1,2,3]){await f.page.waitForFunction(id=>{const row=document.querySelector('.email-row[data-id="'+id+'"]');return row?.isConnected&&row.getBoundingClientRect().height>0;},{},id);await f.page.locator('.email-row[data-id="'+id+'"]').click();await f.page.waitForFunction(id=>document.querySelector('.mail-reader-header h2')?.textContent==='Mensagem '+id,{},id);assert(await f.page.$eval('.mail-reader-header',n=>n.getBoundingClientRect().height>0));assert(await f.page.$eval('#reply',n=>n.getBoundingClientRect().height>0));assert(await f.page.$eval('.mail-reader-scroll',n=>n.clientHeight>0));}
  assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});

test('row trash buttons delete without opening another message and use US dates and AM/PM',async()=>{
 const f=await fixture();try{
  assert.match(await f.page.$eval('.mail-envelope time',n=>n.textContent),/^12\/04\/2026, \d{1,2}:\d{2} [AP]M$/);
  assert.match(await f.page.$eval('.mail-row-top time',n=>n.textContent),/^\d{1,2}:\d{2} [AP]M$/);
  const loads=f.calls.filter(x=>x.method==='agent.mailbox').length;
  await f.page.click('[data-delete-id="3"]');await f.page.waitForFunction(()=>!document.querySelector('.email-row[data-id="3"]'));
  assert.equal(await f.page.$eval('.mail-reader-header h2',n=>n.textContent),'Mensagem 1');
  assert.equal(f.calls.filter(x=>x.method==='agent.mailboxMessage'&&x.input.id===3).length,0);
  await f.page.click('[data-delete-id="1"]');await f.page.waitForFunction(()=>document.querySelector('.mail-reader-header h2')?.textContent==='Mensagem 2');
  assert.equal(f.calls.filter(x=>x.method==='agent.mailbox').length,loads);assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});
test('failed row deletion preserves both the message and the row action',async()=>{
 const f=await fixture({fail:true});try{await f.page.click('[data-delete-id="2"]');await f.page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Falha simulada'));assert.equal(await f.page.$eval('[data-delete-id="2"]',n=>n.disabled),false);assert.equal(await f.page.$eval('.mail-reader-header h2',n=>n.textContent),'Mensagem 1');assert.equal(await f.page.$$('.email-row').then(x=>x.length),3);}finally{await f.browser.close();}
});


test('refresh after a phone deletion removes the stale reader and selects the next email',async()=>{
 const f=await fixture();try{
  // Simulate a provider-side deletion using only the synthetic fixture API.
  await f.page.evaluate(()=>fetch('/api/trpc/agent.deleteMailboxEmail',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({json:{id:1}})}));
  await f.page.click('#sync');await f.page.waitForFunction(()=>document.querySelector('.mail-reader-header h2')?.textContent==='Mensagem 2');
  assert.equal(await f.page.$$('.email-row[data-id="1"]').then(x=>x.length),0);
  await f.page.waitForFunction(()=>!document.querySelector('#sync').disabled);
  for(const id of [2,3])await f.page.evaluate(id=>fetch('/api/trpc/agent.deleteMailboxEmail',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({json:{id}})}),id);
  await f.page.click('#sync');await f.page.waitForFunction(()=>document.querySelector('#detail').textContent.includes('Nenhuma mensagem restante'));
  assert.equal(await f.page.$$('.mail-reader-header').then(x=>x.length),0);assert.deepEqual(f.errors,[]);
 }finally{await f.browser.close();}
});
