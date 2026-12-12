import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const source=await readFile(new URL('../integrations/national-life-browser/surface-mobile.js',import.meta.url),'utf8');
function fixture(navigator={userAgent:'iPhone',platform:'iPhone',maxTouchPoints:5}){
 let id=10;const tabs=new Map([[1,{id:1,url:'https://www.affinityfc.org/agentes/apps'}],[2,{id:2,url:'https://www.nationallife.com/agent/'}]]),created=[],removed=[];
 const chrome={tabs:{async create(options){const tab={id:id++,status:'complete',...options};created.push(options);tabs.set(tab.id,tab);return tab},async get(id){if(!tabs.has(id))throw Error('closed');return tabs.get(id)},async update(id,options){Object.assign(tabs.get(id),options);return tabs.get(id)},async remove(id){removed.push(id);tabs.delete(id)}}};
 const ctx=vm.createContext({chrome,navigator,URL,Set,Map,Number,Promise,Error,setTimeout,createNationalLifeSurface:()=>({desktop:true})});vm.runInContext(source,ctx);return{create:options=>ctx.createNationalLifeMobileSurface(options),tabs,created,removed};
}
test('iPhone e iPad em modo desktop usam abas sem windows API e preservam abas existentes',async()=>{
 for(const navigator of [{userAgent:'iPhone',platform:'iPhone',maxTouchPoints:5},{userAgent:'Macintosh Version/26 Safari',platform:'MacIntel',maxTouchPoints:5}]){
  const f=fixture(navigator),surface=f.create(),reader=await surface.open('https://www.nationallife.com/agent/');assert.equal(f.created[0].active,false);
  await assert.rejects(surface.open('https://www.nationallife.com.evil.invalid/agent/'),/inválido/);
  await assert.rejects(surface.navigate({id:2},'https://www.nationallife.com/agent/'),/não está/);
  await assert.rejects(surface.login(reader),/automática/);await surface.close();assert.equal(f.tabs.size,2);assert(f.tabs.has(1));assert(f.tabs.has(2));
 }
 assert.equal(fixture({userAgent:'Macintosh Safari',platform:'MacIntel',maxTouchPoints:0}).create().desktop,true);
});
test('login móvel fecha apenas sua aba após confirmação e retoma o leitor',async()=>{
 const f=fixture();let signed=false,checks=0;const surface=f.create({interactive:true,pause:async()=>{signed=true},isSignedIn:async()=>{checks++;return signed}}),reader=await surface.open('https://www.nationallife.com/agent/book-of-business');
 await surface.login(reader);assert.equal(f.created[1].active,true);assert(checks>1);assert.equal(f.tabs.size,3);assert.equal(f.tabs.get(reader.id).url,'https://www.nationallife.com/agent/book-of-business');
 await surface.close();assert.equal(f.tabs.size,2);
});
test('timeout móvel limpa suas abas e não aceita autenticação em endereço externo',async()=>{
 const f=fixture(),surface=f.create({interactive:true,pause:async()=>{},isSignedIn:async()=>false,loginAttempts:2});const reader=await surface.open('https://www.nationallife.com/agent/');
 assert.equal(surface.authenticated({status:'complete',url:'https://evil.invalid/agent/'}),false);await assert.rejects(surface.login(reader),/tempo de login/);await surface.close();assert.equal(f.tabs.size,2);
});
test('pacote Safari inclui adaptação móvel, background não persistente e permissões restritas',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'affinity-safari-test-'));try{
  const output=join(dir,'safari.zip');execFileSync(process.execPath,['integrations/five-rings-store/build.mjs','--safari-output='+output],{cwd:new URL('../',import.meta.url),stdio:'pipe'});
  const data=JSON.parse(execFileSync('python3',['-c',"import zipfile,json,sys;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({'manifest':json.loads(z.read('manifest.json')),'background':z.read('national-life-background.js').decode()}))",output],{encoding:'utf8'}));
  assert.equal(data.manifest.background.persistent,false);assert(!data.manifest.background.service_worker);assert(!data.manifest.minimum_chrome_version);assert.equal(data.manifest.host_permissions.length,4);assert.deepEqual(data.manifest.permissions,['scripting','storage']);assert(data.background.includes(source));assert(data.background.includes('job.surface=createNationalLifeMobileSurface(')||data.background.includes('createNationalLifeMobileSurface({'));assert(!data.background.includes('job.surface=createNationalLifeSurface('));
 }finally{await rm(dir,{recursive:true,force:true})}
});
