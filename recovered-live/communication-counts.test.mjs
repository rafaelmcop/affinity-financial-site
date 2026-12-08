import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {markWhatsappRead,whatsappUnread} from './worker/communication-counts.js';import {readFile} from 'node:fs/promises';
function fixture(){
 const db=new DatabaseSync(':memory:');
 const DB={prepare(sql){let args=[];return {
  bind(...values){args=values;return this;},
  async run(){return db.prepare(sql).run(...args);},
  async first(){return db.prepare(sql).get(...args);},
  async all(){return {results:db.prepare(sql).all(...args)};}
 };}};
 return {db,env:{DB}};
}
test('WhatsApp counter excludes read messages and archived chats without confusing retained history with unread data',async()=>{const{db,env}=fixture(),chat='16175550100@c.us';let count=2,messages=[{id:'old',stamp:100,direction:'received'},{id:'new',stamp:101,direction:'received'}];const read=async action=>action==='status'?{state:'ready'}:action==='chats'?[{chat,stamp:101,count},{chat:'16175550101@c.us',stamp:101,count:99,archived:true}]:messages;try{assert.equal(await whatsappUnread(env,'owner@test',read),2);await markWhatsappRead(env,'owner@test',{chat,messages:[messages[0]]});assert.equal(await whatsappUnread(env,'owner@test',read),1);assert.equal(await whatsappUnread(env,'other@test',read),2);await markWhatsappRead(env,'owner@test',{chat,messages});assert.equal(await whatsappUnread(env,'owner@test',read),0);messages.push({id:'same-second',stamp:101,direction:'received'});count=3;assert.equal(await whatsappUnread(env,'owner@test',read),1);count=0;assert.equal(await whatsappUnread(env,'owner@test',read),0);await assert.rejects(markWhatsappRead(env,'owner@test',{chat:'invalid',messages:[]}));}finally{db.close()}});
test('disconnected WhatsApp never treats offline retained-message totals as unread counts',async()=>{const{db,env}=fixture(),calls=[];try{assert.equal(await whatsappUnread(env,'owner@test',async action=>{calls.push(action);return{state:'disconnected'}}),null);assert.deepEqual(calls,['status']);}finally{db.close()}});
test('sidebar, dashboard and pending email counts use the same scoped current inbox definition',async()=>{const source=await readFile(new URL('./worker/current-worker.js',import.meta.url),'utf8');const fn=source.slice(source.indexOf('function mailboxUnreadStatement'),source.indexOf('\n',source.indexOf('function mailboxUnreadStatement')));for(const part of ['lower(m.agentEmail)=?','PROFESSIONAL_MAILBOX_SQL',"m.direction='received'",'m.readAt IS NULL','m.deletedAt IS NULL','m.folderId IS NULL'])assert(fn.includes(part));assert(!source.includes('SELECT COUNT(*) AS total FROM clientEmails WHERE lower(agentEmail)=? AND direction=\'received\' AND readAt IS NULL'));});
