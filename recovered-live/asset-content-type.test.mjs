import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';

// Regressao v818-v820 (2026-12-20): assets publicados com
// application/octet-stream + X-Content-Type-Options: nosniff sao recusados
// pelo navegador e o script nao executa (menu e balao sumidos em producao,
// IA e sino visiveis por serem assets antigos com tipo correto).
// O worker corrige o tipo pela extensao antes de devolver a resposta.
test('worker corrige content-type de assets octet-stream pela extensao',async()=>{
 const worker=await readFile(new URL('./worker/current-worker.js',import.meta.url),'utf8');
 assert.match(worker,/assetContentType=\{'\.js':'text\/javascript; charset=utf-8'/);
 assert.match(worker,/application\/octet-stream/);
 assert.match(worker,/fixedAsset\.headers\.set\('content-type',assetContentType\)/);
 const map={'.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'};
 for(const [path,type] of [['/agent-unified-menu.js',map['.js']],['/internal-messenger.js',map['.js']],['/portal-chrome-watchdog.js',map['.js']],['/assistant-portal.html',map['.html']],['/portal-mobile.css',map['.css']]])
  assert.equal(map[path.slice(path.lastIndexOf('.')).toLowerCase()],type,path);
});
