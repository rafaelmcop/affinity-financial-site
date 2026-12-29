import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import {readFile} from 'node:fs/promises';import {launchBrowser} from './test-support/browser.mjs';

// Ficha nunca some + pre-preenchimento amarelado (Rafael, 2026-12-28):
// aplicacao concluida vinculada a apolice antiga lapsada aparece em
// Concluidas; ao digitar o nome numa aplicacao nova, o cliente cadastrado
// e identificado e os dados antigos entram em amarelo para revisar.
const rows=[
 {id:1,clientName:'Cliente Em Andamento',clientEmail:'andamento@example.invalid',status:'draft',createdAt:'2026-12-28 12:00:00',applicationDate:'2026-12-28'},
 {id:2,clientName:'Andrielly Camila Gomes Luz',clientEmail:'andrielly@example.invalid',clientPhone:'8575550100',status:'completed',matchedPolicyId:137,createdAt:'2026-12-28 20:26:59',applicationDate:'2026-12-28',productInterest:'Term 30',premiumBudget:100},
 {id:3,clientName:'Cliente Submetida Vinculada',clientEmail:'vinculada@example.invalid',status:'submitted',matchedPolicyId:55,createdAt:'2026-12-27 12:00:00',applicationDate:'2026-12-27'},
 {id:4,clientName:'Cliente Outra Licenca',clientEmail:'outra@example.invalid',status:'submitted_elsewhere',createdAt:'2026-12-26 12:00:00',applicationDate:'2026-12-26'}
];
const full={id:2,clientName:'Andrielly Camila Gomes Luz',clientEmail:'andrielly@example.invalid',clientPhone:'8575550100',birthDate:'1995-03-04',address:'1 Example Street',city:'Everett',state:'MA',zipCode:'02149',maritalStatus:'Solteiro(a)',occupation:'Synthetic job',beneficiaries:[{name:'Beneficiaria Exemplo',relationship:'Filha',birthDate:'',percentage:100}],contacts:[],attachments:[]};
const policies=[{id:137,clientName:'Andrielly Gomes Luz',clientEmail:'andrielly@example.invalid',clientPhone:'8575550100',birthDate:'1995-03-04',status:'lapse',product:'Term'}];

function fixtureServer(){
 return http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://fixture.invalid'),path=url.pathname;
  const json=value=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(value));};
  if(path.startsWith('/api/trpc/')){
   const name=path.slice('/api/trpc/'.length);
   const input=JSON.parse(url.searchParams.get('input')||'{}').json||{};
   const data=name==='agent.listApplications'?rows
    :name==='agent.listPolicies'?policies
    :name==='agent.getApplication'?full
    :{};
   return json({result:{data:{json:data}}});
  }
  if(path==='/api/materials/clients')return json({items:[{name:'Andrielly Camila Gomes Luz',email:'andrielly@example.invalid',address:'1 Example Street'}]});
  try{
   let body=await readFile(new URL('./public'+(path==='/agent-applications'?'/agent-applications.html':path),import.meta.url));
   if(path==='/agent-applications')body=body.toString().replace(/<script\b[^>]*src=[^>]*>[\s\S]*?<\/script>/gi,'').replace('</body>','<script src="/agent-applications.js"></script></body>');
   res.setHeader('content-type',path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html');
   res.end(body);
  }catch{res.statusCode=404;res.end();}
 });
}

test('completed application matched to a lapsed policy stays visible in Concluidas',async()=>{
 const server=fixtureServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await launchBrowser();
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:900,height:1100});
  await page.goto('http://127.0.0.1:'+server.address().port+'/agent-applications');
  await page.waitForSelector('[data-edit]');
  const ids=()=>page.$$eval('[data-edit]',els=>els.map(el=>Number(el.dataset.edit)));
  assert.deepEqual(await ids(),[1]);
  await page.click('[data-tab="completed"]');
  assert.deepEqual((await ids()).sort(),[2,3,4]);
  const text=await page.$eval('#list',el=>el.textContent);
  assert.match(text,/Andrielly Camila Gomes Luz/);
  assert.match(text,/Concluída · apólice vinculada/);
  assert.match(text,/Submetida sob outra licença/);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});

test('typing an existing client name offers yellow prefill without overwriting manual fields',async()=>{
 const server=fixtureServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await launchBrowser();
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width:900,height:1100});
  await page.goto('http://127.0.0.1:'+server.address().port+'/agent-applications?nova=1');
  await page.waitForSelector('#clientName');
  await page.type('#city','Cidade Manual');
  await page.type('#clientName','Andrielly Camila');
  await page.waitForSelector('#application-prefill-suggestions button');
  const suggestion=await page.$eval('#application-prefill-suggestions',el=>el.textContent);
  assert.match(suggestion,/Andrielly Camila Gomes Luz/);
  assert.match(suggestion,/lapsada/);
  await page.click('#application-prefill-suggestions button');
  await page.waitForFunction(()=>document.getElementById('clientEmail').classList.contains('prefilled-old'));
  assert.equal(await page.$eval('#clientName',el=>el.value),'Andrielly Camila Gomes Luz');
  assert.equal(await page.$eval('#clientEmail',el=>el.value),'andrielly@example.invalid');
  assert.equal(await page.$eval('#address',el=>el.value),'1 Example Street');
  assert.equal(await page.$eval('#city',el=>el.value),'Cidade Manual');
  assert.equal(await page.$eval('#city',el=>el.classList.contains('prefilled-old')),false);
  const note=await page.$eval('#application-prefill-note',el=>el.textContent);
  assert.match(note,/amarelo/);
  assert.match(note,/em andamento/);
  // Editar um campo amarelo tira o amarelo (revisado/atualizado).
  await page.type('#address',' Novo');
  assert.equal(await page.$eval('#address',el=>el.classList.contains('prefilled-old')),false);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
