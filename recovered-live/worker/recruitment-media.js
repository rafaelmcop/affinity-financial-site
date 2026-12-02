import {validMediaBytes} from './public-media.js';
const types={'video/mp4':'mp4','video/webm':'webm','image/jpeg':'jpg','image/png':'png','image/webp':'webp'},MAX=80*1024*1024;
const seedId='national-training-camp-2026-11';
export async function careerMediaSchema(env){
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS recruitmentMedia(id TEXT PRIMARY KEY,title TEXT NOT NULL,eventDate TEXT NOT NULL,location TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',fileId TEXT,deleted INTEGER NOT NULL DEFAULT 0,createdBy TEXT NOT NULL,createdAt TEXT DEFAULT CURRENT_TIMESTAMP)").run();
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS recruitmentMediaFiles(id TEXT PRIMARY KEY,objectKey TEXT NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL,createdBy TEXT NOT NULL,createdAt TEXT DEFAULT CURRENT_TIMESTAMP)').run();
 await env.DB.prepare("INSERT OR IGNORE INTO recruitmentMedia(id,title,eventDate,location,description,createdBy) VALUES(?,?,?,?,?,?)").bind(seedId,'National Training Camp','2026-11','Colorado, EUA','Nosso encontro de treinamento em novembro de 2026.','system').run();
}
export function mediaRecord(input){
 const text=(key,max)=>String(input[key]||'').trim().slice(0,max),title=text('title',160),eventDate=text('eventDate',10),location=text('location',180),description=text('description',3000);
 if(title.length<2||!location||!/^\d{4}-(0[1-9]|1[0-2])(?:-\d{2})?$/.test(eventDate)||eventDate.length===10&&(!Number.isFinite(Date.parse(eventDate+'T12:00:00Z'))||new Date(eventDate+'T12:00:00Z').toISOString().slice(0,10)!==eventDate))throw Object.assign(Error('Informe título, data válida e localização.'),{status:400});
 return{title,eventDate,location,description};
}
export async function careerMediaRoute(request,env,identity,{json,readJson}){
 const url=new URL(request.url),base='/api/recruitment/media';if(!url.pathname.startsWith(base))return null;
 const manager=identity.canManageMedia===true,fail=(msg,status)=>json({error:msg},status);
 const mutation=request.method==='POST';
 if(!['GET','HEAD','POST'].includes(request.method))return fail('Método inválido.',405);
 if(mutation&&(!manager||request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site'))return fail('Somente o Admin mestre pode alterar a linha do tempo.',403);
 await careerMediaSchema(env);
 if(url.pathname===base+'/upload'){
  if(!mutation)return fail('Use o envio de arquivo.',405);if(!env.PUBLIC_MEDIA)return fail('Armazenamento indisponível.',503);
  const mime=(request.headers.get('content-type')||'').split(';')[0],ext=types[mime],size=Number(request.headers.get('content-length'));
  if(!ext)return fail('Envie MP4, WebM, JPG, PNG ou WebP. Para fotos HEIC, exporte como JPG.',415);
  if(!Number.isSafeInteger(size)||size<=0||size>MAX)return fail('O arquivo deve ter até 80 MB.',413);
  const used=await env.DB.prepare('SELECT coalesce(sum(size),0) total FROM recruitmentMediaFiles').first();if(Number(used.total)+size>2*1024*1024*1024)return fail('O espaço da linha do tempo está cheio. Remova arquivos antes de adicionar novos.',507);
  const id=crypto.randomUUID(),key='recruitment/'+id+'.'+ext;
  try{await env.PUBLIC_MEDIA.put(key,request.body,{httpMetadata:{contentType:mime}});const sample=await env.PUBLIC_MEDIA.get(key,{range:{offset:0,length:32}});if(!sample||sample.size!==size||!validMediaBytes(mime,await sample.arrayBuffer())){await env.PUBLIC_MEDIA.delete(key);return fail('Arquivo inválido. Exporte novamente em um dos formatos aceitos.',415);}await env.DB.prepare('INSERT INTO recruitmentMediaFiles(id,objectKey,mime,size,createdBy) VALUES(?,?,?,?,?)').bind(id,key,mime,size,identity.email).run();return json({id,mime});}catch{await env.PUBLIC_MEDIA.delete(key).catch(()=>{});return fail('O upload não foi concluído. Tente novamente.',503);}
 }
 const file=/^\/api\/recruitment\/media\/files\/([a-f0-9-]{36})$/.exec(url.pathname);
 if(file){
  if(mutation)return fail('Método inválido.',405);const row=await env.DB.prepare('SELECT * FROM recruitmentMediaFiles WHERE id=?').bind(file[1]).first();if(!row||!env.PUBLIC_MEDIA)return fail('Arquivo não encontrado.',404);
  const visible=await env.DB.prepare('SELECT id FROM recruitmentMedia WHERE fileId=? AND deleted=0').bind(row.id).first();if(!visible&&!manager)return fail('Arquivo não encontrado.',404);
  const range=request.headers.get('range');if(range&&!/^bytes=(\d*)-(\d*)$/.test(range))return new Response(null,{status:416,headers:{'content-range':'bytes */'+row.size}});
  let object;try{object=request.method==='HEAD'?await env.PUBLIC_MEDIA.head(row.objectKey):await env.PUBLIC_MEDIA.get(row.objectKey,{range:request.headers});}catch{return new Response(null,{status:416,headers:{'content-range':'bytes */'+row.size}});}if(!object)return fail('Arquivo não encontrado.',404);
  const h={'content-type':row.mime,'cache-control':'private, no-store','x-content-type-options':'nosniff','accept-ranges':'bytes','content-length':String(object.range?.length||row.size)};if(object.range)h['content-range']=`bytes ${object.range.offset}-${object.range.offset+object.range.length-1}/${row.size}`;
  return new Response(request.method==='HEAD'?null:object.body,{status:object.range?206:200,headers:h});
 }
 if(url.pathname!==base)return fail('Não encontrado.',404);
 if(!mutation){const rows=await env.DB.prepare('SELECT m.*,f.mime FROM recruitmentMedia m LEFT JOIN recruitmentMediaFiles f ON f.id=m.fileId WHERE m.deleted=0 ORDER BY m.eventDate DESC,m.createdAt DESC').all();return json({canManage:manager,items:rows.results.map(row=>({id:row.id,title:row.title,eventDate:row.eventDate,location:row.location,description:row.description,mime:row.mime||'video/mp4',url:row.id===seedId?'/recruitment-training-camp-2026-11.mp4':base+'/files/'+row.fileId,poster:row.id===seedId?'/recruitment-training-camp-2026-11.jpg':null}))});}
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return fail('Formato inválido.',415);
 const input=await readJson(request,12000),id=String(input.id||crypto.randomUUID());if(id!==seedId&&!/^[a-f0-9-]{36}$/.test(id))return fail('Registro inválido.',400);
 const existing=await env.DB.prepare('SELECT * FROM recruitmentMedia WHERE id=? AND deleted=0').bind(id).first();
 if(input.action==='delete'){if(!existing)return fail('Registro não encontrado.',404);await env.DB.prepare('UPDATE recruitmentMedia SET deleted=1 WHERE id=?').bind(id).run();if(existing.fileId){const old=await env.DB.prepare('SELECT objectKey FROM recruitmentMediaFiles WHERE id=?').bind(existing.fileId).first();if(old&&env.PUBLIC_MEDIA)await env.PUBLIC_MEDIA.delete(old.objectKey);await env.DB.prepare('DELETE FROM recruitmentMediaFiles WHERE id=?').bind(existing.fileId).run();}return json({ok:true});}
 const data=mediaRecord(input),fileId=String(input.fileId||existing?.fileId||'')||null;
 if(id!==seedId){const upload=fileId?await env.DB.prepare('SELECT id FROM recruitmentMediaFiles WHERE id=? AND createdBy=?').bind(fileId,identity.email).first():null;if(!upload&&(!existing?.fileId||fileId!==existing.fileId))return fail('Selecione uma foto ou vídeo antes de salvar.',400);}
 await env.DB.prepare('INSERT INTO recruitmentMedia(id,title,eventDate,location,description,fileId,createdBy) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,eventDate=excluded.eventDate,location=excluded.location,description=excluded.description,fileId=excluded.fileId').bind(id,data.title,data.eventDate,data.location,data.description,fileId,identity.email).run();return json({ok:true,id});
}
