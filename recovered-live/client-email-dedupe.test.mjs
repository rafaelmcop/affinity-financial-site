import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {findCrmPerson,findClientByEmail,completeClientFields,normalizeEmail} from './worker/person-identity.js';

function fixture(){
 const db=new DatabaseSync(':memory:');
 db.exec("CREATE TABLE crmClients(id INTEGER PRIMARY KEY,name TEXT,email TEXT,phone TEXT,whatsapp TEXT,status TEXT,source TEXT,assignedAdminEmail TEXT,nextFollowUpAt TEXT,notes TEXT,createdAt TEXT,updatedAt TEXT,birthDate TEXT,address TEXT)");
 const adapter={prepare(sql){let args=[];return{bind(...v){args=v;return this},async run(){const r=db.prepare(sql).run(...args);return{meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}},async first(){return db.prepare(sql).get(...args)},async all(){return{results:db.prepare(sql).all(...args)}}}}};
 return{db,env:{DB:adapter},close:()=>db.close()};
}

test('um cadastro por e-mail: nome com/sem meio encontra a mesma ficha, a mais completa',async()=>{
 const f=fixture();try{
  f.db.prepare("INSERT INTO crmClients(id,name,email,assignedAdminEmail) VALUES(1,'Rafael Santana','Cliente@Example.com','agent@example.com')").run();
  f.db.prepare("INSERT INTO crmClients(id,name,email,address,assignedAdminEmail) VALUES(2,'Rafael da Silva Santana',' cliente@example.com ','1 Main St','agent@example.com')").run();
  f.db.prepare("INSERT INTO crmClients(id,name,email,address,assignedAdminEmail) VALUES(3,'Outra Pessoa','cliente@example.com','9 Other St','outro@example.com')").run();
  const found=await findCrmPerson(f.env,'agent@example.com',{clientName:'Rafael Santana',email:'CLIENTE@example.com'});
  assert.equal(found.id,2); // mais completa, mesmo dono
  assert.equal(normalizeEmail('  A@B.com '),'a@b.com');
  assert.equal(await findClientByEmail(f.env,'agent@example.com',''),null);
  assert.equal(await findClientByEmail(f.env,'agent@example.com','ninguem@example.com'),null);
 }finally{f.close();}
});

test('completar ficha preenche vazios sem apagar dado existente',async()=>{
 const f=fixture();try{
  f.db.prepare("INSERT INTO crmClients(id,name,email,phone,assignedAdminEmail) VALUES(1,'Rafael Santana','c@example.com','111','agent@example.com')").run();
  await completeClientFields(f.env,'agent@example.com',1,{phone:'222',address:'1 Main St',birthDate:'1990-01-01'});
  const row=f.db.prepare('SELECT phone,address,birthDate FROM crmClients WHERE id=1').get();
  assert.deepEqual({...row},{phone:'111',address:'1 Main St',birthDate:'1990-01-01'});
 }finally{f.close();}
});

test('portas de criacao e busca respeitam um cadastro por e-mail',()=>{
 const board=readFileSync(new URL('./worker/crm-board.js',import.meta.url),'utf8');
 assert.match(board,/candidates\.find\(c=>String\(c\.email/);
 const calendar=readFileSync(new URL('./worker/calendar-providers.js',import.meta.url),'utf8');
 assert.match(calendar,/compatiblePersonName\(c\.name,event\.name\)/);
 const materials=readFileSync(new URL('./worker/material-library.js',import.meta.url),'utf8');
 assert.match(materials,/const emailKey=String\(row\.email/);
 const worker=readFileSync(new URL('./worker/current-worker.js',import.meta.url),'utf8');
 assert.match(worker,/existing: true/);
});
