import test from'node:test';import assert from'node:assert/strict';import{crmAccountScope}from'./worker/crm-portal-scope.js';
const req=referer=>new Request('https://www.affinityfc.org/api/trpc/crm.activities',{headers:referer?{referer}:{}});
test('agent, assistant and dual-role agent views cannot use administrative CRM visibility',()=>{
 assert.equal(crmAccountScope('both',req('https://www.affinityfc.org/agentes/cliente?clientId=62'),null),'agent');assert.equal(crmAccountScope('both',req('https://www.affinityfc.org/admin/crm'),{assistantId:1}),'agent');assert.equal(crmAccountScope('agent',req('https://www.affinityfc.org/admin/crm'),null),'agent');assert.equal(crmAccountScope('both',req('https://evil.test/admin/crm'),null),'agent');assert.equal(crmAccountScope('both',req(),null),'agent');assert.equal(crmAccountScope('both',req('https://www.affinityfc.org/admin/crm'),null),'both');assert.equal(crmAccountScope('admin',req('https://www.affinityfc.org/admin/crm'),null),'admin');
});
