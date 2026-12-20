import {agentBusiness} from './agent-business.js';
import {resolvePolicyAgent} from './agent-hierarchy.js';
const schema=[`CREATE TABLE IF NOT EXISTS portalMaterials(id TEXT PRIMARY KEY,title TEXT NOT NULL,category TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',filename TEXT NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL,sha256 TEXT NOT NULL,createdBy TEXT NOT NULL,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,`CREATE TABLE IF NOT EXISTS portalMaterialChunks(materialId TEXT NOT NULL,part INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(materialId,part))`];
export async function ensureMaterials(db){for(const sql of schema)await db.prepare(sql).run();}
const policySchema=`CREATE TABLE IF NOT EXISTS policyAgentPages(id TEXT PRIMARY KEY,agentEmail TEXT NOT NULL UNIQUE,createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`;
export async function policyAgentPage(request,env){
 const url=new URL(request.url);if(url.pathname!=='/api/policy-agent')return null;
 if(request.method!=='GET')return Response.json({error:'Método inválido.'},{status:405});
 const id=url.searchParams.get('id')||'';if(!/^[a-f0-9-]{36}$/.test(id))return Response.json({error:'Agente não encontrado.'},{status:404});
 await env.DB.prepare(policySchema).run();
 let row=await env.DB.prepare("SELECT a.email AS owner,a.name,a.phone,a.whatsapp,a.contactEmail FROM policyAgentPages p JOIN adminAccounts a ON lower(a.email)=lower(p.agentEmail) WHERE p.id=? AND a.isActive=1 AND a.status='approved' AND a.accountType IN ('agent','both')").bind(id).first();
 let reassigned=false;
 if(!row){
  const known=await env.DB.prepare('SELECT id,agentEmail FROM policyAgentPages WHERE id=?').bind(id).first();
  if(!known)return Response.json({error:'Agente não encontrado.'},{status:404});
  row=await resolvePolicyAgent(env,known.agentEmail);
  if(!row)return Response.json({error:'Atendimento não disponível no momento.'},{status:404});
  reassigned=true;
 }
 const business=row.owner?await agentBusiness(env,row.owner):null;return Response.json({name:row.name,phone:row.phone||row.whatsapp||'',email:row.contactEmail||'',...(business?{business:{affinityTeam:business.affinityTeam,company:business.company,website:business.website}}:{}),...(reassigned?{reassigned:true}:{})},{headers:{'cache-control':'no-store'}});
}
const json=(data,status=200)=>Response.json(data,{status});
export function validateMaterial(body){
 const title=String(body.title||'').trim(),category=String(body.category||'Outros').trim(),description=String(body.description||'').trim(),filename=String(body.filename||'').replace(/[\x00-\x1f\x7f\/\\"]/g,'_').slice(0,180);
 if(!title||title.length>160||!category||category.length>60||description.length>1500||!filename)throw Error('Informe título, categoria e arquivo válidos.');
 if(typeof body.data!=='string'||body.data.length>14000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(body.data))throw Error('Arquivo inválido.');
 const bytes=Uint8Array.from(atob(body.data),c=>c.charCodeAt(0));if(!bytes.length||bytes.length>10*1024*1024)throw Error('O limite por arquivo é 10 MB.');
 const ext=filename.split('.').pop().toLowerCase(),mimes={pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'};
 const magic=ext==='pdf'?new TextDecoder().decode(bytes.slice(0,5))==='%PDF-':['docx','xlsx','pptx'].includes(ext)?bytes[0]===80&&bytes[1]===75&&bytes[2]===3&&bytes[3]===4:ext==='png'?[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b):['jpg','jpeg'].includes(ext)?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:false;
 if(!mimes[ext]||!magic)throw Error('Use PDF, DOCX, XLSX, PPTX, PNG ou JPG com conteúdo válido.');
 return {title,category,description,filename,mime:mimes[ext],size:bytes.length,bytes,data:body.data};
}
async function readBody(request,limit=14100000){const reader=request.body?.getReader();if(!reader)throw Error('Solicitação vazia.');let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw Error('O limite por arquivo é 10 MB.');}chunks.push(value);}return JSON.parse(await new Blob(chunks).text());}
export async function materialLibrary(request,env,auth){
 const url=new URL(request.url),path=url.pathname;
 if(!['/agentes/materiais','/admin/materiais','/material-library.html'].includes(path)&&!path.startsWith('/api/materials'))return null;
 const email=await auth.email(request,env);if(!email)return path.startsWith('/api/')?json({error:'Entre novamente no portal.'},401):Response.redirect(new URL(path.startsWith('/admin/')?'/admin/login':'/agentes/login',url),302);
 const access=await auth.access(email,env),account=access.account;
 if(!account?.isActive||account.status!=='approved'||!['admin','both','agent'].includes(account.accountType))return json({error:'Acesso não permitido.'},403);
 const admin=['admin','both'].includes(account.accountType);
 if(path==='/admin/materiais'&&!admin)return json({error:'Somente Admin.'},403);
 if(['/agentes/materiais','/admin/materiais','/material-library.html'].includes(path))return env.ASSETS.fetch(new Request(new URL('/material-library.html',url),request));
 if(path==='/api/materials/client-address'&&request.method==='POST'){
  if(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return json({error:'Origem não autorizada.'},403);
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Envie JSON.'},415);
  let body;try{body=await readBody(request,4096);}catch{return json({error:'Solicitação inválida.'},400);}
  if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Solicitação inválida.'},400);
  if(body.clientId!=null&&(!Number.isSafeInteger(Number(body.clientId))||Number(body.clientId)<=0))return json({error:'Cliente inválido.'},400);
  const name=String(body.name||'').normalize('NFC').trim(),address=String(body.address||'').normalize('NFC').split(/\r?\n/).map(s=>s.trim().replace(/[ \t]+/g,' ')).filter(Boolean).join('\n'),owner=email.toLowerCase();
  if(!name||name.length>180||address.length<8||address.length>240||!/[0-9]/.test(address)||!/[A-Za-zÀ-ÿ]/.test(address)||/[\x00-\x08\x0b-\x1f\x7f]/.test(address))return json({error:'Informe nome e endereço completos.'},400);
  const id=Number(body.clientId);let rows;
  if(Number.isSafeInteger(id)&&id>0)rows=await env.DB.prepare('SELECT id,name,address FROM crmClients WHERE id=? AND lower(assignedAdminEmail)=?').bind(id,owner).all();
  else rows=await env.DB.prepare('SELECT id,name,address FROM crmClients WHERE lower(assignedAdminEmail)=? AND lower(trim(name))=lower(?) LIMIT 2').bind(owner,name).all();
  const matches=(rows.results||[]).filter(row=>row.name.normalize('NFC').trim().toLowerCase()===name.toLowerCase());
  if(matches.length>1)return json({error:'Selecione o cliente na busca para salvar o endereço na ficha correta.'},409);
  if(!matches.length)return json({saved:false,reason:'not_found'});
  const client=matches[0];if(String(client.address||'').trim())return json({saved:false,reason:'already_has_address'});
  const result=await env.DB.batch([
   env.DB.prepare("UPDATE crmClients SET address=?,updatedAt=CURRENT_TIMESTAMP WHERE id=? AND lower(assignedAdminEmail)=? AND trim(coalesce(address,''))=''").bind(address,client.id,owner),
   env.DB.prepare("INSERT INTO crmActivities(clientId,type,content,createdBy) SELECT ?,'note',?,? WHERE changes()>0").bind(client.id,'Endereço cadastrado na geração dos documentos da caixa: '+address,owner)
  ]);
  return json({saved:Number(result[0]?.meta?.changes??result[0]?.changes)>0,clientId:client.id});
 }
 if(path==='/api/materials/client'&&request.method==='GET'){
  const clientId=Number(url.searchParams.get('clientId')),applicationId=Number(url.searchParams.get('applicationId')),owner=email.toLowerCase();let row;
  if(Number.isSafeInteger(clientId)&&clientId>0)row=await env.DB.prepare('SELECT id AS clientId,name,address FROM crmClients WHERE id=? AND lower(assignedAdminEmail)=?').bind(clientId,owner).first();
  else if(Number.isSafeInteger(applicationId)&&applicationId>0)row=await env.DB.prepare("SELECT clientName AS name,trim(coalesce(address,'')||CASE WHEN trim(coalesce(city,''))<>'' THEN ', '||city ELSE '' END||CASE WHEN trim(coalesce(state,''))<>'' THEN ', '||state ELSE '' END||CASE WHEN trim(coalesce(zipCode,''))<>'' THEN ' '||zipCode ELSE '' END) AS address FROM agentApplications WHERE id=? AND lower(agentEmail)=?").bind(applicationId,owner).first();
  return row?json({name:row.name,address:row.address||'',...(row.clientId?{clientId:row.clientId}:{applicationId})}):json({error:'Cliente não encontrado na sua carteira.'},404);
 }
 if(path==='/api/materials/clients'&&request.method==='GET'){
  const q=String(url.searchParams.get('q')||'').trim().slice(0,100);
  if(q.length<2)return json({items:[]});
  const pattern='%'+q.replace(/[\\%_]/g,c=>'\\'+c)+'%',owner=email.toLowerCase();
  const clients=await env.DB.prepare("SELECT id,name,email,address FROM crmClients WHERE lower(assignedAdminEmail)=? AND name LIKE ? ESCAPE '\\' ORDER BY name COLLATE NOCASE LIMIT 8").bind(owner,pattern).all();
  const applications=await env.DB.prepare("SELECT id,clientName AS name,clientEmail AS email,trim(coalesce(address,'')||CASE WHEN trim(coalesce(city,''))<>'' THEN ', '||city ELSE '' END||CASE WHEN trim(coalesce(state,''))<>'' THEN ', '||state ELSE '' END||CASE WHEN trim(coalesce(zipCode,''))<>'' THEN ' '||zipCode ELSE '' END) AS address FROM agentApplications WHERE lower(agentEmail)=? AND clientName LIKE ? ESCAPE '\\' ORDER BY updatedAt DESC,id DESC LIMIT 8").bind(owner,pattern).all();
  const items=[],seen=new Map();for(const row of [...clients.results.map(row=>({...row,clientId:row.id})),...applications.results.map(row=>({...row,applicationId:row.id}))]){const emailKey=String(row.email||'').trim().toLowerCase(),key=emailKey||String(row.name||'').trim().toLowerCase(),existing=seen.get(key);if(existing){if(!existing.address&&row.address)existing.address=row.address;if(String(row.name||'').length>existing.name.length)existing.name=String(row.name);if(!existing.clientId&&row.clientId)existing.clientId=row.clientId;continue;}const item={...(row.clientId?{clientId:row.clientId}:{applicationId:row.applicationId}),name:String(row.name||''),email:String(row.email||''),address:String(row.address||'')};seen.set(key,item);items.push(item);}
  return json({items:items.slice(0,8)});
 }
 if(path==='/api/materials/personalization'&&request.method==='GET'){
  if(!['agent','both'].includes(account.accountType))return json({error:'Entre com uma conta de agente para gerar a própria etiqueta.'},403);
  await env.DB.prepare(policySchema).run();
  await env.DB.prepare('INSERT OR IGNORE INTO policyAgentPages(id,agentEmail) VALUES(?,?)').bind(crypto.randomUUID(),email.toLowerCase()).run();
  const row=await env.DB.prepare("SELECT p.id,a.name,a.phone,a.address,a.whatsapp,a.contactEmail FROM policyAgentPages p JOIN adminAccounts a ON lower(a.email)=lower(p.agentEmail) WHERE lower(p.agentEmail)=?").bind(email.toLowerCase()).first();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS agentPrintIdentities(owner TEXT PRIMARY KEY,senderName TEXT NOT NULL,senderAddress TEXT NOT NULL)').run();
  const identity=await env.DB.prepare('SELECT senderName,senderAddress FROM agentPrintIdentities WHERE owner=?').bind(email.toLowerCase()).first();
  const business=await agentBusiness(env,email);return json({senderName:identity?.senderName||row.name,senderAddress:identity?.senderAddress||row.address||'',name:row.name,phone:row.phone||row.whatsapp||'',email:row.contactEmail||'',affinityTeam:business.affinityTeam,company:business.company,website:business.website,url:(business.affinityTeam?'https://www.affinityfc.org':'https://portal.affinityfc.org')+'/minha-apolice?agente='+row.id});
 }
 await ensureMaterials(env.DB);
 if(path==='/api/materials'&&request.method==='GET'){const rows=await env.DB.prepare("SELECT id,title,category,description,filename,mime,size,createdAt FROM portalMaterials WHERE id<>'73a536f7-4949-4893-9bee-e38e05768713' ORDER BY title COLLATE NOCASE").all();return json({items:rows.results||[],canManage:admin});}
 const match=path.match(/^\/api\/materials\/([a-f0-9-]{36})$/);
 if(match&&request.method==='GET'){
  const row=await env.DB.prepare('SELECT * FROM portalMaterials WHERE id=?').bind(match[1]).first();if(!row)return json({error:'Material não encontrado.'},404);
  const parts=await env.DB.prepare('SELECT data FROM portalMaterialChunks WHERE materialId=? ORDER BY part').bind(row.id).all();
  const data=(parts.results||[]).map(p=>p.data).join(''),bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  if(bytes.length!==row.size)return json({error:'Arquivo indisponível. Avise o Admin.'},503);
  return new Response(bytes,{headers:{'content-type':row.mime,'content-disposition':`attachment; filename="material.${row.filename.split('.').pop()}"; filename*=UTF-8''${encodeURIComponent(row.filename)}`,'x-content-type-options':'nosniff','cache-control':'private, no-store'}});
 }
 if(!admin)return json({error:'Somente Admin pode alterar os materiais.'},403);
 if(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return json({error:'Origem não autorizada.'},403);
 if(path==='/api/materials'&&request.method==='POST'){
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Envie JSON.'},415);
  let material;try{material=validateMaterial(await readBody(request));}catch(error){return json({error:error.message||'Arquivo inválido.'},400);}
  const id=crypto.randomUUID(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',material.bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const statements=[env.DB.prepare('INSERT INTO portalMaterials(id,title,category,description,filename,mime,size,sha256,createdBy) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,material.title,material.category,material.description,material.filename,material.mime,material.size,hash,email)];
  for(let start=0,part=0;start<material.data.length;start+=262144,part++)statements.push(env.DB.prepare('INSERT INTO portalMaterialChunks(materialId,part,data) VALUES(?,?,?)').bind(id,part,material.data.slice(start,start+262144)));
  await env.DB.batch(statements);return json({ok:true,id},201);
 }
 if(match&&request.method==='DELETE'){await env.DB.batch([env.DB.prepare('DELETE FROM portalMaterialChunks WHERE materialId=?').bind(match[1]),env.DB.prepare('DELETE FROM portalMaterials WHERE id=?').bind(match[1])]);return json({ok:true});}
 return json({error:'Método ou endereço inválido.'},405);
}
