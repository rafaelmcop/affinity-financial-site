import {test} from 'node:test';import assert from 'node:assert/strict';import {sendAllowed} from './send-permission.mjs';
test('manual authorization permits only explicitly marked requests while automation stays blocked',()=>{
const env={WHATSAPP_SEND_ENABLED:'false',WHATSAPP_MANUAL_SEND_ENABLED:'true'};
assert.equal(sendAllowed(env,{manual:true}),true);
for(const input of [{},{manual:false},{manual:'true'},undefined])assert.equal(sendAllowed(env,input),false);
assert.equal(sendAllowed({WHATSAPP_SEND_ENABLED:'false'},{manual:true}),false);
});

test('only signed team scope can enable team automation while client automation stays paused',()=>{const input={automation:true,occasion:'agent_relationship'},env={WHATSAPP_AUTOMATIONS_PAUSED:'true'},scope={purpose:'agent_relationship',owner:'agent-team-0123456789abcdef01234567@affinity-whatsapp.invalid'};assert.equal(sendAllowed(env,input),false);assert.equal(sendAllowed(env,input,scope),true);assert.equal(sendAllowed(env,{automation:true,occasion:'birthday'},scope),false);assert.equal(sendAllowed(env,input,{...scope,owner:'other@example.invalid'}),false);});
