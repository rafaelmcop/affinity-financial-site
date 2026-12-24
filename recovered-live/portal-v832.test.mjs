import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {renderWhatsAppPage} from './worker/affinity-agent-whatsapp-portal.js';

// v833 (Rafael 2026-12-24): celular preso em codigo antigo (marcador v831 nao
// aparecia), agenda da semana sem deslizar pro lado (colunas compactadas
// encaixando os 7 dias em qualquer tela).

test('agenda da semana encaixa sem rolagem lateral nem largura minima',async()=>{
 const agenda=await readFile(new URL('./public/assets/AgentWeeklyAgenda.js',import.meta.url),'utf8');
 assert.ok(!agenda.includes('overflow-x:auto'),'agenda ainda tem rolagem lateral');
 assert.ok(!agenda.includes('min-width:560px'),'agenda ainda tem largura minima');
 assert.ok(agenda.includes('grid-template-columns:34px repeat(7,minmax(0,1fr))'),'colunas nao sao fluidas');
 assert.ok(agenda.includes('@media(max-width:560px)'),'sem compactacao pra celular');
 assert.ok(agenda.includes('@media(min-width:700px)'),'sem respiro pra iPad');
 assert.ok(agenda.includes('.aff-week-hour{height:40px;font-size:11px;padding:3px 1px;text-align:center;white-space:nowrap;'),'horario pode quebrar');
 const dash=await readFile(new URL('./public/assets/AgentDashboard-Bt7UFJOs.js',import.meta.url),'utf8');
 assert.ok(dash.includes('AgentWeeklyAgenda.js?v=12'),'dashboard nao fura o cache da agenda');
});

test('atualizacao forcada: versao no servidor, checagem no cliente, reload unico',async()=>{
 const worker=await readFile(new URL('./worker/current-worker.js',import.meta.url),'utf8');
 assert.ok(worker.includes("url.pathname==='/portal-version.json'"),'sem rota de versao');
 assert.ok(worker.includes("version:'v833'"),'versao do servidor nao e v833');
 assert.ok(worker.includes("portalHtml.headers.set('cache-control','no-store, no-cache, must-revalidate')"),'HTML do portal sem no-store');
 assert.ok(!worker.includes('20261223-home1'),'script antigo ainda referenciado');
 assert.ok(worker.includes('20261224-v833'),'scripts sem versao nova');
 const watchdog=await readFile(new URL('./public/portal-chrome-watchdog.js',import.meta.url),'utf8');
 assert.ok(watchdog.includes('fetch("/portal-version.json", { cache: "no-store" })'),'cliente nao checa versao');
 assert.ok(watchdog.includes('affinityPortalReloadedFor'),'reload pode repetir em loop');
 assert.ok(watchdog.includes('20261224-v833'),'watchdog sem versao nova');
 const menu=await readFile(new URL('./public/agent-unified-menu.js',import.meta.url),'utf8');
 assert.ok(!menu.includes('20261223-home1'),'menu ainda carrega balao antigo');
});

test('marcador v833 visivel no cabecalho do WhatsApp',()=>{
 const page=renderWhatsAppPage();
 assert.ok(page.includes('>v833</span>'),'marcador v833 ausente');
 assert.ok(!page.includes('>v831</span>'),'marcador antigo presente');
});
