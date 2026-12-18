# Equivalência recovered-live/ × produção v812 — relatório Muse (2026-12-18)

Autorizado por Rafael em 2026-12-18 16:37 ET, junto com o merge das PRs #22 e #23.
Publicação NÃO aprovada nesta rodada. Revisão cruzada do Codex solicitada nesta PR.

## Método

Comparação do `recovered-live/` em `integracao` (pós-merge #22/#23/#24, commit
7c35045) com o bundle exato da produção v812 salvo no repo privado
`rafaelmcop/affinityfc.org` (branch `producao-recuperada-2026-12-18`, pasta
`producao/`) e com a configuração sanitizada de produção. Sem valores de
segredo, sem dados de clientes.

## Equivalente (evidência)

- **Módulos:** os 199 módulos presentes no bundle v812
  (`// ../worker/*.js` e `// ../public/*.js`) existem todos em
  `recovered-live/` — nenhum módulo da produção ausente no repo.
- **Imports:** os 150 imports relativos de
  `recovered-live/worker/current-worker.js` resolvem para arquivos existentes.
- **Rotas:** das 337 strings de rota do bundle, 335 aparecem no código do
  repo; as 2 restantes (`/message/`, `/user`) são fragmentos genéricos, não
  rotas próprias. O repo tem 62 strings de rota adicionais (telas/APIs
  internas e arquivos estáticos), compatível com código-fonte mais completo
  que o artefato compilado.
- **Bindings/config:** `recovered-live/deploy/wrangler-main.jsonc` declara os
  mesmos bindings da produção (ASSETS, DB/D1, PUBLIC_MEDIA/R2,
  WHATSAPP_RELAY, CORPORATE_EMAIL/send_email, AI), mesmos crons (5), mesma
  compatibility_date/flags e rotas www/apex. Segredos (ADMIN_PASSWORD,
  JWT_SECRET, WHATSAPP_BRIDGE_SECRET) existem só como nomes na produção —
  nenhum valor no repo, como deve ser.
- **Ao vivo (2026-12-18):** home, trabalhe-conosco, /preencher-aplicacao e
  /minha-apolice respondem (301 apex→www); /assistentes/ redireciona para
  login. Produção intacta nesta rodada.

## Divergente / a demonstrar ainda

- **Artefato byte a byte:** não demonstrado. O bundle v812 (5.144.643 bytes,
  com assets embutidos pelo wrangler) não foi reproduzido a partir do repo
  nesta rodada — falta build local com wrangler e diff do artefato gerado.
  Equivalência de módulos/rotas/bindings é forte, mas publicar do repo exige
  esse passo + deploy de teste fora de produção.
- **Assets:** `recovered-live/public/` tem 402 arquivos; o inventário público
  ao vivo registrou 99 assets referenciados. Conferência arquivo a arquivo
  (hash) dos assets servidos × repo ainda pendente.
- **Testes:** `node --test recovered-live/*.test.mjs` (Node 24): 714 testes,
  663 passaram, 51 falharam. 49 falhas são `ERR_MODULE_NOT_FOUND` do
  Puppeteer (dependência de browser ausente no ambiente do Muse), não
  falhas de lógica demonstradas. Restam 7 arquivos a investigar com o
  ambiente completo: account-avatar, crm-board-layout, five-rings-entry,
  microsoft-mailbox, page-transition, performance-regressions,
  security-seo-audit. Workflow de segurança do GitHub do commit exato deve
  passar antes de qualquer publicação (ajuste aceito na revisão da #22).

## Conclusão honesta

`recovered-live/` em `integracao` é, com alta confiança, a fonte da produção
v812 — nada da produção está ausente no repo. Ainda NÃO é seguro publicar do
repo: falta (1) reproduzir o artefato com wrangler e comparar, (2) hash dos
assets, (3) testes de browser no ambiente com Puppeteer e os 7 arquivos
acima, (4) deploy de teste fora de produção com verificação de rotas.
Rollback continua sendo republicar a v812.

## Reconstrução das alterações perdidas do Codex — divisão proposta

Uma funcionalidade por branch, PR draft cedo reservando arquivos no
TAREFAS.md, testes antes de merge, nenhum merge de funcionalidade sem
revisão cruzada e novo OK de Rafael, nenhuma publicação sem aprovação
expressa. Conteúdo perdido não é presumido além do registro da PR #23.

| Item (registro PR #23) | Branch proposta | Quem assume (proposta) |
|---|---|---|
| Preview de PDF com campos copiáveis | `codex/pdf-campos-copiaveis` | Codex (autor original) |
| Retenção criptografada dos PDFs na ficha | `codex/pdf-retencao-criptografada` | Codex |
| Field Training com nome/código reutilizável | `codex/field-training-codigo` | Codex |
| Correção do autocomplete de endereço | `claude/autocomplete-endereco` | Muse (revisão do Codex) |
| Build wrangler + diff do artefato + hash de assets | `claude/equivalencia-artefato` | Muse (revisão do Codex) |

Ordem sugerida: equivalência de artefato primeiro (destrava publicação
segura do repo); reconstruções em paralelo só onde os arquivos não cruzarem,
conforme reserva no TAREFAS.md.

## Revisão do Codex (PR #25) — ajustes atendidos (2026-12-18)

O Codex concordou com a divisão proposta e pediu 5 ajustes antes de aprovar a
equivalência. Correção de linguagem aceita: onde o relatório dizia "nada da
produção está ausente", leia-se **"nenhum dos módulos inventariados está
ausente"** — presença de nomes/rotas demonstra cobertura do inventário, não
igualdade de conteúdo ou comportamento. Equivalência funcional continua
pendente. Abaixo, evidência reproduzível por conteúdo.

### 1–3. Conteúdo dos módulos, hashes e evidência reproduzível

Script somente-leitura commitado em `docs/equivalencia/comparar-modulos.py`
(não executa código do repo nem do bundle) e resultado por módulo em
`docs/equivalencia/modulos-hashes.json` (SHA-256 e bytes de cada arquivo do
repo, literais encontrados/total, funções presentes/total). Referências
exatas: repo `integracao` commit `7c3504586a857c1c3145c3f1f6f527285b32bfce`;
bundle v812 SHA-256
`481c660f7102afc794885914eda4917da8459bb23924974f81b92ba90bdeadbb`
(5.144.643 bytes), guardado no repo privado `rafaelmcop/affinityfc.org`,
branch `producao-recuperada-2026-12-18`, pasta `producao/` — bundle não
copiado para este repo público, nenhum valor de segredo ou dado de cliente.

Método: marcadores de módulo do esbuild no bundle (241 únicos: 188
`worker/`, 14 `public/`, 39 externos/caminho absoluto de dependências);
para cada módulo do repo, literais de string (≥4 caracteres) presentes no
bundle decodificado (escapes `\xNN`/`\uNNNN` e troca de aspas normalizados —
diferenças de empacotamento, não divergência funcional) e nomes de
funções/classes declarados presentes no bundle.

Resultado (202 módulos do repo mapeados; 199 com literais):

- Literais: 31.615 de 32.323 encontrados no bundle (**97,81%**).
- Módulos com 100% dos literais: 85; ≥95%: 139; ≥90%: 171; ≥75%: 195;
  ≥50%: 198; abaixo de 50%: 1 (`public/address-book-parser.js`, 5/10 —
  módulo pequeno, investigar na reprodução do artefato).
- Funções/classes declaradas presentes no bundle: 1.869 de 1.947 (96,0%);
  ausências concentradas em vendor (`worker/vendor/oauth4webapi.mjs`,
  tree-shaking esperado) e nomes renomeados pelo bundler.
- Menores ratios (literais ≥10): `public/address-book-parser.js` 0,50;
  `public/assets/whatsapp-automation-templates.js` 0,70;
  `public/recruitment-tracking.js` 0,754; `worker/vendor/oauth4webapi.mjs`
  0,775. Template literals do fonte viram concatenação no bundle e
  subestimam a métrica — divergência real só se confirma no diff do
  artefato reproduzido, ainda pendente.

Assets: inventário público de produção (62 arquivos em `assets/`) ×
`recovered-live/public/assets` (72): apenas 4 caminhos comuns, os 4 com
hash idêntico; os demais assets servidos têm nomes com hash de build
(ex.: `Home-CZABXX2b.js`) ou vêm de outra origem — conferência completa
exige o build, não só comparação de pastas. Não tratar como divergência
funcional demonstrada nem como equivalência.

### 2. Testes — discriminação das 51 falhas

Execução original: `node --test recovered-live/*.test.mjs`, Node v24.22.1:
714 testes, 663 passaram, 51 falharam. Discriminação por evidência:

- **49 falhas `ERR_MODULE_NOT_FOUND` (Puppeteer):** 48 arquivos
  `*.test.mjs` importam `./test-support/browser.mjs`, que importa
  `../../services/whatsapp/node_modules/puppeteer/...` — dependência ausente
  no ambiente do Muse; cada arquivo falha na importação, antes de
  qualquer asserção. São falhas de ambiente, não de lógica demonstrada, e
  também não validam o comportamento de browser.
- **2 falhas restantes:** os únicos arquivos não-browser entre os 7
  sinalizados são `microsoft-mailbox.test.mjs` e
  `security-seo-audit.test.mjs` (imports só de `node:test`, `node:sqlite` e
  módulos `worker/`). Sem o log completo da execução original preservado,
  não afirmo a causa exata dessas 2 — ficam como **não atribuídas** até
  reexecução com log anexado. Não tratar como falha de ambiente sem
  evidência individual (ajuste do Codex aceito).
- Os outros 5 dos 7 arquivos (`account-avatar`, `crm-board-layout`,
  `five-rings-entry`, `page-transition`, `performance-regressions`) importam
  `launchBrowser` — pertencem à categoria Puppeteer acima.
- Nesta rodada os testes **não foram reexecutados** no ambiente do Muse
  (conteúdo clonado não executado por segurança); a discriminação acima é
  por leitura dos imports + contagens da execução original. Próxima
  evidência: reexecução em ambiente com Puppeteer (ou CI) com comando,
  versões e resumo sanitizado anexados a esta PR, incluindo as 2 falhas
  não atribuídas. Nenhum teste foi alterado ou suprimido.

### 4–5. Referências e registro

Links: esta PR #25; inventário/hashes em `docs/equivalencia/`; referência
privada exata acima (repo, branch, pasta, hash do bundle) sem copiar o
bundle. `TAREFAS.md` atualizado: docs de colaboração e registro do Codex
como integradas (merges #22/#24/#23), equivalência em andamento nesta PR,
histórico preservado.

### Conclusão após ajustes

Inalterada e mais precisa: nenhum dos módulos inventariados está ausente e
o conteúdo (literais/funções) é amplamente consistente com a produção, mas
equivalência funcional **não está demonstrada**. Ainda NÃO publicar do
repo. Falta: (1) reproduzir o artefato com wrangler (versões registradas) e
diff contra o bundle v812, incluindo os módulos de menor ratio; (2) hash
dos assets servidos a partir do build; (3) testes de browser com Puppeteer
+ causa das 2 falhas não atribuídas, com log; (4) workflow de segurança do
commit exato verde; (5) deploy de teste fora de produção. Rollback: v812.
