// Foto de celular (iPhone) costuma passar de 8 MB ou vir em HEIC, que o
// WhatsApp nao aceita como imagem. Antes de enviar, converte/reduz para
// JPEG no proprio aparelho; arquivo pequeno e compativel passa intacto.
export const MEDIA_MAX_BYTES=8000000;
// O navegador grava voz como "audio/webm;codecs=opus" (Chrome/Edge),
// "audio/ogg;codecs=opus" (Firefox) ou "audio/mp4" (Safari), e alguns
// aparelhos nao preenchem o tipo. A ponte do WhatsApp valida o tipo de
// forma estrita e rejeitava o audio gravado com o erro generico
// "Revise o telefone, a mensagem e o arquivo." Normalizar para o tipo
// base, mapeando apelidos e usando a extensao como reserva.
export function normalizeAudioMime(mime,filename=''){
 const base=String(mime||'').toLowerCase().split(';')[0].trim();
 const aliases={'audio/x-m4a':'audio/mp4','audio/m4a':'audio/mp4','audio/mp3':'audio/mpeg','audio/x-mpeg':'audio/mpeg','audio/opus':'audio/ogg','audio/x-wav':'audio/wav','audio/wave':'audio/wav','audio/3gpp':'audio/mp4','audio/amr':'audio/ogg'};
 if(aliases[base])return aliases[base];
 if(/^audio\/(ogg|webm|mpeg|mp4|wav)$/.test(base))return base;
 const ext=String(filename||'').toLowerCase().match(/\.(ogg|opus|webm|mp3|m4a|mp4|wav)$/)?.[1];
 return {ogg:'audio/ogg',opus:'audio/ogg',webm:'audio/webm',mp3:'audio/mpeg',m4a:'audio/mp4',mp4:'audio/mp4',wav:'audio/wav'}[ext]||'audio/webm';
}
export function needsImageConversion(blob){
 const type=String(blob?.type||'').toLowerCase();
 return /image\/(heic|heif)/.test(type)||blob.size>MEDIA_MAX_BYTES;
}
async function decodeImage(blob){
 if(typeof createImageBitmap==='function'){
  try{return await createImageBitmap(blob,{imageOrientation:'from-image'});}catch{}
  try{return await createImageBitmap(blob);}catch{}
 }
 const url=URL.createObjectURL(blob);
 try{
  const img=new Image();
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('decode'));img.src=url;});
  return img;
 }finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
export async function compressImageBlob(blob){
 const source=await decodeImage(blob).catch(()=>{throw Error('Não foi possível ler essa foto. Tente escolher outra imagem ou tirar a foto de novo.');});
 const width=source.naturalWidth||source.width,height=source.naturalHeight||source.height;
 if(!width||!height)throw Error('Não foi possível ler essa foto. Tente escolher outra imagem.');
 for(const [maxSide,quality] of [[2048,.85],[1600,.8],[1280,.75],[1024,.7]]){
  const scale=Math.min(1,maxSide/Math.max(width,height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
  const out=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
  if(out&&out.size<=MEDIA_MAX_BYTES)return out;
 }
 throw Error('A foto continua muito grande mesmo reduzida. Tente outra imagem.');
}
export function createMediaDraft(root=document){
 const el=id=>root.getElementById(id);let version=0,reader=null,url=null,loading=false;
 function clear(){version++;loading=false;if(reader?.readyState===1)reader.abort();reader=null;if(url)URL.revokeObjectURL(url);url=null;el('mediaImage').value='';el('mediaDraft').hidden=true;for(const id of ['voicePreview','mediaImagePreview','mediaVideoPreview']){const node=el(id);node.pause?.();node.removeAttribute('src');node.hidden=true;}el('mediaProgress').hidden=true;el('mediaStatus').textContent='';}
 function status(text,busy=false){el('mediaStatus').textContent=text;el('mediaProgress').hidden=!busy;if(busy)el('mediaProgress').removeAttribute('value');}
 async function prepare(blob,kind,name){clear();if(!blob.size)throw Error('Selecione um arquivo válido.');
  let mime=kind==='audio'?normalizeAudioMime(blob.type,name):blob.type||'',filename=name;const token=version;
  if(kind==='image'&&needsImageConversion(blob)){
   el('mediaDraft').hidden=false;status('Preparando a foto…',true);
   blob=await compressImageBlob(blob);if(token!==version)throw new DOMException('Arquivo removido.','AbortError');
   mime='image/jpeg';filename=String(name||'foto').replace(/\.[^.]+$/,'')+'.jpg';
  }
  if(blob.size>MEDIA_MAX_BYTES)throw Error('Selecione um arquivo de até 8 MB.');
  loading=true;el('mediaLabel').textContent=filename+' · '+(blob.size>=1048576?(blob.size/1048576).toFixed(1)+' MB':Math.max(1,Math.round(blob.size/1024))+' KB');el('mediaDraft').hidden=false;status('Preparando arquivo…',true);el('clearMedia').disabled=false;
  try{const data=await new Promise((resolve,reject)=>{const current=new FileReader();reader=current;current.onprogress=e=>{if(token===version&&e.lengthComputable){el('mediaProgress').max=e.total;el('mediaProgress').value=e.loaded;}};current.onload=()=>resolve(String(current.result).split(',')[1]);current.onerror=()=>reject(Error('Não foi possível ler o arquivo.'));current.onabort=()=>reject(new DOMException('Arquivo removido.','AbortError'));current.readAsDataURL(blob);});if(token!==version)throw new DOMException('Arquivo removido.','AbortError');url=URL.createObjectURL(blob);const preview=kind==='audio'?'voicePreview':kind==='image'?'mediaImagePreview':kind==='video'?'mediaVideoPreview':null;if(preview){el(preview).src=url;el(preview).hidden=false;}status('Pronto para enviar. O upload começa ao clicar em Enviar.');return{data,mime,filename};}catch(error){if(token===version)status('Falha ao preparar: '+error.message);throw error;}finally{if(token===version)loading=false;}}
 return{prepare,clear,status,get loading(){return loading;}};
}
