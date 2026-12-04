import test from 'node:test';import assert from 'node:assert/strict';import {teamMessageMetadata} from './team-message-metadata.mjs';
const owner='agent-team-'+ 'a'.repeat(24)+'@affinity-whatsapp.invalid',now=1800000000;
test('dedicated send-only team session stores direct replies without downloading media or accepting group messages',()=>{
 const m={id:{_serialized:'false_12025550100@c.us_demo'},from:'12025550100@c.us',fromMe:false,timestamp:now,body:'Resposta de teste'};
 assert.equal(teamMessageMetadata(owner,m,'send',now)[4],'received');assert.equal(teamMessageMetadata('other@example.invalid',m,'send',now),null);assert.equal(teamMessageMetadata(owner,{...m,from:'12345678@g.us'},'send',now),null);assert.equal(teamMessageMetadata(owner,{...m,timestamp:now-31*86400},'send',now),null);
 const media=teamMessageMetadata(owner,{...m,body:'',hasMedia:true,_data:{mimetype:'application/pdf'}},'send',now);assert.equal(media[3],'[Anexo recebido]');assert.equal(media[7],null);assert.equal(media[12],'metadata_only');
});
