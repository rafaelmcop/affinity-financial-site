import {test} from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';
const require=createRequire(import.meta.url);
test('patched filesystem dependencies preserve WhatsApp authentication imports and archive selection',async()=>{const wa=require('whatsapp-web.js');assert.equal(typeof wa.Client,'function');assert.equal(typeof wa.LocalAuth,'function');assert.equal(typeof wa.RemoteAuth,'function');const glob=require('glob'),{Minimatch}=require('minimatch');assert(new Minimatch('**/*.txt').match('nested/keep.txt'));const dir=await mkdtemp(path.join(tmpdir(),'affinity-dependency-'));try{await mkdir(path.join(dir,'nested'));await writeFile(path.join(dir,'nested','keep.txt'),'Synthetic fixture');await writeFile(path.join(dir,'ignore.bin'),'Not selected');assert.deepEqual(glob.sync('**/*.txt',{cwd:dir}),['nested/keep.txt']);const chunks=[],archive=require('archiver')('zip');const completed=new Promise((resolve,reject)=>{archive.on('data',c=>chunks.push(c));archive.on('end',resolve);archive.on('error',reject)});archive.glob('**/*.txt',{cwd:dir});await archive.finalize();await completed;const bytes=Buffer.concat(chunks);assert.equal(bytes.readUInt32LE(0),0x04034b50);assert(bytes.includes(Buffer.from('nested/keep.txt')));assert(!bytes.includes(Buffer.from('ignore.bin')));const controller=new AbortController();controller.abort();await assert.rejects(glob.glob('**/*',{cwd:dir,signal:controller.signal}));}finally{await rm(dir,{recursive:true,force:true})}});

test('patched ZIP extraction blocks sibling-directory traversal while extracting normal files',async()=>{
 const {readFile,access}=await import('node:fs/promises'),unzipper=require('unzipper');
 const root=await mkdtemp(path.join(tmpdir(),'affinity-zip-boundary-'));
 async function zip(name){const chunks=[],archive=require('archiver')('zip');const done=new Promise((resolve,reject)=>{archive.on('data',c=>chunks.push(c));archive.on('end',resolve);archive.on('error',reject)});archive.append('Synthetic safe content',{name});await archive.finalize();await done;return Buffer.concat(chunks);}
 try{
  const good=await zip('keep.txt');await (await unzipper.Open.buffer(good)).extract({path:path.join(root,'normal')});assert.equal(await readFile(path.join(root,'normal','keep.txt'),'utf8'),'Synthetic safe content');
  const prepared=await zip('xx/target-evil/escaped.txt'),original=Buffer.from('xx/target-evil/escaped.txt'),bad=Buffer.from('../target-evil/escaped.txt');
  let offset=0,replaced=0;while((offset=prepared.indexOf(original,offset))>=0){bad.copy(prepared,offset);offset+=bad.length;replaced++;}assert(replaced>=2);
  try{await (await unzipper.Open.buffer(prepared)).extract({path:path.join(root,'target')});}catch{/* Rejecting the malicious entry is valid. */}
  await assert.rejects(access(path.join(root,'target-evil','escaped.txt')));
 }finally{await rm(root,{recursive:true,force:true});}
});
