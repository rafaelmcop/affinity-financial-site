import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';

// Pedido Rafael 2026-12-21: nome dele associado no Google a seguro de vida,
// plano de protecao, aposentadoria e college. Pagina publica propria +
// sitemap + links internos + dados estruturados Person/InsuranceAgency.
test('pagina publica rafael-cunha com os quatro temas e schema',async()=>{
 const page=await readFile(new URL('./public/rafael-cunha.html',import.meta.url),'utf8');
 assert.match(page,/<title>Rafael Cunha \| Seguro de Vida, Plano de Proteção, Aposentadoria e College/);
 assert.match(page,/rel="canonical" href="https:\/\/www\.affinityfc\.org\/rafael-cunha\.html"/);
 for(const term of ['Seguro de vida','Plano de proteção','Plano de aposentadoria','Planos college','Affinity Financial Consulting'])
  assert.ok(page.includes(term),term);
 const ld=page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
 assert.ok(ld,'json-ld presente');
 const graph=JSON.parse(ld[1])['@graph'];
 const person=graph.find(n=>n['@type']==='Person');
 assert.equal(person.name,'Rafael Cunha');
 assert.ok(person.knowsAbout.includes('Seguro de vida'));
 assert.ok(person.sameAs.some(u=>u.includes('instagram.com/_ralphcunha_')));
});
test('sitemap e links internos apontam para rafael-cunha',async()=>{
 const sitemap=await readFile(new URL('./public/sitemap.xml',import.meta.url),'utf8');
 assert.ok(sitemap.includes('https://www.affinityfc.org/rafael-cunha.html'));
 const index=await readFile(new URL('./public/index.html',import.meta.url),'utf8');
 assert.ok(index.includes('/rafael-cunha.html'));
 const landing=await readFile(new URL('./public/seguro-de-vida-para-brasileiros-nos-eua.html',import.meta.url),'utf8');
 assert.ok(landing.includes('/rafael-cunha.html'));
});
