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
