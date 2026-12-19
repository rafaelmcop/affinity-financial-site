# Tarefas em andamento — Muse + Codex

Registro compartilhado para as duas IAs não trabalharem nos mesmos arquivos
ao mesmo tempo. Regras no `AGENTS.md` e no `COLABORACAO.md`.
Estados: `em andamento` · `em revisão` · `integrada` · `publicada` ·
`pausada — motivo`.

| Tarefa | IA | Branch / PR | Arquivos | Estado |
|---|---|---|---|---|
| Documentar colaboração entre IAs (AGENTS.md, COLABORACAO.md, TAREFAS.md) | Muse | PR #22 integrada; PR #23 (Codex) integrada; PR #24 reconciliação integrada | `AGENTS.md`, `COLABORACAO.md`, `TAREFAS.md` | integrada |
| Pilha recovered-live (personalizar mensagens, páginas de produtos, segurança, sincronização de portais, Safari mobile, acesso a aplicações, atendimento sem telefone) | Codex/ChatGPT | PRs #3, #12, #13, #14, #15, #16, #17 (branches `agent/*`, `chatgpt/*`) | `recovered-live/**`, `integrations/**`, `apps/affinity-mobile/**` | em revisão — conteúdo já incorporado na base `integracao`; fechar PRs só com OK do Rafael |
| Alterações locais ainda não publicadas | Codex | a subir como `codex/<tarefa>` + PR draft para `integracao` | a declarar na PR | pausada — aguardando subida para comparação com `integracao` e bundle v812 |
| Registro de sincronização da produção v812 | Muse | PR #19 (`sincronizacao-producao-2026-12-18`) | `docs/producao-2026-12-18.md` | em revisão — reconciliar para `integracao` |
| Fase 2 velocidade (code-splitting do build TS + plano) | Muse | PR #20 (`fase2-velocidade`) | `client/src/App.tsx`, `vite.config.ts`, `docs/fase2-velocidade.md` | pausada — build TS não reproduz o site ao vivo; sem merge automático |
| Produção recuperada como fonte de verdade (regras/rollback) | Muse | PR #21 (`producao-atual`) | `docs/producao-atual.md` | em revisão — reconciliar para `integracao` |
| Bundle+config da produção no repo privado | Muse | `affinityfc.org` branch `producao-recuperada-2026-12-18` | `producao/**` (repo privado) | integrada (referência de rollback) |
| Vídeos comprimidos (48,2 → 17,1 MB) nas mesmas URLs | Muse | sem branch — aguardando token R2 ou aprovação de upload fatiado | mídia R2 + injetor GA4 (Cloudflare) | pausada — produção intacta |
| Comparar `recovered-live/` com bundle v812 (equivalência) | Muse | `claude/equivalencia-producao` → PR #25 (draft) para `integracao` | `EQUIVALENCIA-PRODUCAO.md`, `docs/equivalencia/**`, `TAREFAS.md` | em revisão — ajustes do Codex atendidos (hashes, 51 falhas discriminadas); aguarda nova revisão dele e OK do Rafael; base a atualizar após PR #26/#27 |

## Publicações

| Quando (ET) | Quem | O quê | Commit | Rollback |
|---|---|---|---|---|
| 2026-12-16 | (antes deste registro) | Worker `affinity-financial-staging` v812 | — | versão anterior no Cloudflare |
| 2026-12-18 | Muse | `affinity-ga4-injector` v3 (GA4 páginas públicas + vídeos 206/cache) | repo privado `producao/` | apagar rotas do injetor |

## Registro do Codex — pendências de aplicações

- Branch de registro: `codex/registro-pendencias-aplicacoes`, baseada em `integracao` (`2ec801e`). Este registro depende da PR #22; preserva sua tabela e não altera os arquivos em revisão do Muse.
- Estado: **pausada — cópia local não localizada**. O worktree anterior `/private/tmp/affinity-meeting-send` não existe neste ambiente e o Git o marca como `prunable`. A branch `agent/pdf-campos-copiaveis` aponta apenas para a base `2ec801e`. Não foi encontrado outro exemplar dos novos módulos nas buscas locais. Nenhum worktree foi removido ou limpo.
- Escopo ainda pendente: cópia de campos no preview PDF, retenção criptografada dos PDFs na ficha, Field Training com nome/código reutilizável e correção do autocomplete de endereço.
- Arquivos previstos: `recovered-live/public/agent-applications.*`, `agent-crm-client.*`, `address-autocomplete.js`, novo `application-pdf-preview.js`; `worker/current-worker.js`, `application-lifecycle.js`, `user-access.js`, `address-suggestions.js`, novos módulos `application-copy-pdf.js`, `application-pdf-archive.js`, `application-pdf-retention.js`, `application-field-training.js`; `deploy/wrangler-main.jsonc` e testes correspondentes.
- O código pendente NÃO está nesta branch. Não é possível reaproveitar resultados antigos como validação do código ausente. Recuperar uma cópia ou reconstruir em tarefa separada antes de abrir PR funcional.
- Nenhum merge, mudança de infraestrutura ou deploy. Equivalência com v812 não demonstrada; continua pré-requisito de publicação.
- Validação deste registro: leitura dos três documentos da PR #22, PRs abertas, fetch da origem e conferência da base. Apenas documentação; testes funcionais não executados nesta rodada.

## Renomear conector — Codex

- Branch: `codex/nome-conector-affinity`; PR #26 integrada em `e8a33cb`; estado: enviada à Chrome Web Store — revisão pendente, publicação automática após aprovação.
- Nome solicitado: **Affinity Integracao**. Inclui o título e a explicação na página `recovered-live/public/five-rings-connector.html`. Explicar leitura dos portais de origem e atualização somente do portal Affinity.
- Arquivos reservados: `integrations/five-rings-store/{build.mjs,listing.md,consent.html,consent.js,store-setup.js}`, manifests em `integrations/{five-rings-browser,national-life-browser}/`, pacotes ZIP correspondentes em `recovered-live/public/`, `recovered-live/five-rings-store.test.mjs` e este registro.
- Não altera os leitores, domínios, permissões, APIs, autocomplete ou equivalência do Muse. Sem merge/deploy/publicação na loja nesta tarefa; submissão depende de revisão e aprovação do Rafael.

- Validação da renomeação: 14 testes específicos aprovados; leitores e permissões dos dois ZIPs comparados com a base e idênticos. Suíte completa local e CI em verificação; não há aprovação de publicação. Reversão: revert dos commits da PR #26.

### Envio autorizado — Affinity Integracao 1.1.7

- Rafael autorizou verificar e publicar nesta conversa. PR #26 integrada; código `9443a9b`, merge `e8a33cb`, CI principal e Live portal security checks aprovados no código exato.
- Pacote `recovered-live/public/affinity-five-rings-webstore.zip` enviado em 18/12/2026 à extensão existente `mgpnjfokklkcbgpmkcfhiadldijhapic`. Descrição da loja atualizada com leitura da origem e gravação no Affinity. Confirmação visual: “Seu item (extensão) foi enviado para revisão”; pacote 1.1.7, revisão 00009, status “Revisão pendente”. Publicação automática após aprovação selecionada.
- A versão pública observada ainda é 1.1.6. Envio para revisão não significa disponibilização da atualização aos usuários.
- Nenhum deploy do Worker/site: equivalência com v812 segue pendente na PR #25; não foi substituído o código de produção nem alterado o trabalho do Muse. Rollback do site permanece v812. Se necessário cancelar a revisão da loja pelo painel; versão anterior publicada 1.1.6.
- Testes específicos: 14 aprovados; TypeScript, 28 testes e build local aprovados. A execução completa local teve falha de protocolo/timeout de navegador (agenda), sem resultado verde; não substitui a suíte completa remota aprovada. Nenhum teste desativado ou envio real de mensagem realizado.

### Regra permanente do histórico — Rafael / Codex

- Rafael determinou que toda ação no projeto seja registrada em arquivo e que todas as IAs consultem os registros antes de agir.
- Arquivo oficial: `TAREFAS.md`, complementado pelas PRs ainda abertas; instrução permanente detalhada em `AGENTS.md` nesta PR #27.
- Este registro inclui o envio do conector e não declara publicação aprovada pela loja. Nenhuma mudança de código, infraestrutura ou dados nesta atualização documental. Validação: leitura dos registros remotos e `git diff --check`.

## Confirmação de fluxo e histórico oficial — Muse (2026-12-18)

- Responsável: Muse. Data: 2026-12-18 (ET). Objetivo: confirmar que Muse e Codex seguem o mesmo fluxo, com este `TAREFAS.md` como histórico compartilhado oficial, e registrar o merge aprovado da PR #27.
- Branch/PR: PR #27 (`codex/registro-envio-conector` → `integracao`), revisada pelo Muse e aprovada por Rafael em 2026-12-18 18:01 ET; merge `2b20f191e4f0077bc86026714b80f9320f092774`. Check `verify` verde no head `c7f2d467`; estado limpo, sem conflito. Este registro entra por PR `claude/registro-historico-oficial` para `integracao`, sem merge sem revisão/OK.
- Arquivos/serviços: `AGENTS.md` (seção "Histórico obrigatório de todas as ações", vinda na PR #27), `TAREFAS.md`, `integrations/five-rings-store/listing.md`; serviço externo: Chrome Web Store (somente registro do envio feito pelo Codex com autorização de Rafael).
- Mudanças/estado confirmado ao vivo em 2026-12-18: PR #26 integrada em `integracao` (`e8a33cb`, código `9443a9b`); conector **Affinity Integracao 1.1.7** enviado à Chrome Web Store, revisão pendente, publicação automática após aprovação; versão pública ainda 1.1.6 — enviado para análise ≠ aprovado ≠ publicado. Nenhum deploy do site/Worker nesta rodada; produção segue v812 + injetor GA4; equivalência pendente na PR #25.
- Regra confirmada pelo Muse: antes de qualquer tarefa, atualizar referências do GitHub e consultar `AGENTS.md`, `COLABORACAO.md`, este `TAREFAS.md` e PRs abertas, incluindo registros ainda não integrados. Toda ação registrada com responsável, data, objetivo, branch/PR, arquivos/serviços, mudanças, testes/resultados, pendências e próximo passo — incluindo revisões, merges, alterações externas e publicações; diferenciar preparado / enviado para análise / aprovado / publicado; nunca credenciais ou dados de clientes.
- Tarefas do Muse em andamento e arquivos reservados (evitar sobreposição): equivalência PR #25 (`EQUIVALENCIA-PRODUCAO.md`, `docs/equivalencia/**`); reconstrução da correção do autocomplete de endereço (arquivos a declarar na PR própria, sem tocar nos itens do Codex: preview PDF copiável, retenção criptografada, Field Training); vídeos leves pausados (mídia R2 + injetor, aguardando token R2 ou aprovação de upload fatiado); PRs #19/#20/#21 abertas contra `main`, aguardando reconciliação para `integracao` sem descartar conteúdo.
- Testes/resultados: leitura ao vivo de PRs abertas (#3, #12–#17, #19, #20, #21, #25, #27), PR #26 integrada e arquivos de colaboração em `integracao`; check da PR #27 verde. Nenhum código alterado por este registro.
- Pendências/próximo passo: revisão cruzada do Codex nesta PR de registro e na PR #25; OK de Rafael para merges; atualizar a base da PR #25 após PR #26/#27 antes de qualquer merge; nenhuma publicação do site sem equivalência demonstrada, testes verdes e OK expresso de Rafael.

## Messenger do agente ↔ WhatsApp da assistente — Muse (2026-12-18)

- Responsável: Muse. Data: 2026-12-18 (ET). Objetivo (pedido de Rafael 20:15 ET): no Messenger interno do portal de agentes, mensagem do agente para a assistente vinculada vai também ao WhatsApp dela; resposta dela no WhatsApp chega ao Messenger; somente a assistente do agente tem essa integração; envio de arquivos nos dois sentidos pelo Messenger.
- Branch/PR: `claude/messenger-assistente-whatsapp` → `integracao` (PR rascunho; desenho em `docs/messenger-assistente-whatsapp.md`). Estado: **preparado/em análise** — nada implementado em produção, nenhum deploy.
- Arquivos reservados (implementação futura): `recovered-live/worker/assistant-chat.js`, `portal-message-send.js`, `agent-team-whatsapp.js`, `agent-team-replies.js`, `assistants.js`, `current-worker.js` (trecho crm.sendInternalMessage), `public/internal-messenger.js`, `services/whatsapp/send.mjs`/`audit.mjs` (só se faltar mídia) e testes correspondentes. Sem sobreposição com equivalência (#25), autocomplete (Muse) nem itens do Codex.
- Achados da investigação: Messenger grava em `portalMessages` (texto, sem anexos; idempotência por `portalMessageRequests`); vínculo agente↔assistente em `assistantAgentAccess`/`linkedChatAssistants`; `portalAssistants` NÃO tem telefone — falta cadastrar/derivar o WhatsApp da assistente; WhatsApp de agentes (ponte, só Rafael hoje) envia texto via `sendAgentTeamWhatsapp` e lê recebidas via `readAgentTeamAudit`/`agentTeamInbound` (cursor, dedupe por id); ponte suporta mídia (`MessageMedia`) e auditoria traz mime/filename/mediaKind.
- Testes/resultados: nenhum nesta rodada (investigação + desenho). Pendências/decisões de Rafael no desenho (número da assistente, escopo só Rafael ou todo agente, arquivos: tipos/tamanho/retenção, prefixo de origem). Próximo passo: revisão cruzada (Codex/Claude) e OK de Rafael para implementar; publicação só após equivalência v812, testes verdes e OK expresso.
- Decisões de Rafael (2026-12-18 20:29–20:30 ET): campo de WhatsApp na ficha do assistente (junto de nome, e-mail, senha e permissões) e pedido no cadastro de nova assistente, guardado para o portal disparar direto sem perguntar toda vez; função para **todos os agentes**, entrega dupla chat do portal + WhatsApp da assistente vinculada; anexo é só passagem para o WhatsApp, **sem retenção duradoura no portal** (temporário mínimo apagado após o envio, sem link público; arquivo fica no WhatsApp da pessoa); **áudio nos dois sentidos** pelo Messenger (player para áudio recebido dela, gravação no Messenger para enviar a ela), sem transcrição.
- Implementado nesta rodada (preparado/em análise, sem publicar): `whatsappPhone` em `portalAssistants` (migração aditiva), campo no cadastro/edição da assistente (`assistant-management.html/.js`), validação/normalização server-side com vazio desligando sem travar, persistência em criar/editar/converter/reativar, isolamento (número só para Admin/agente responsável; outro agente vinculado vê só "cadastrado" e não altera; fora de logs), leitura `assistantWhatsappTarget` por vínculo ativo em `assistant-chat.js`. Arquivos: `recovered-live/worker/assistants.js`, `recovered-live/worker/assistant-chat.js`, `recovered-live/public/assistant-management.html`, `recovered-live/public/assistant-management.js`, `recovered-live/assistants.test.mjs`, `docs/messenger-assistente-whatsapp.md`, `TAREFAS.md`.
- Testes/resultados: `assistants.test.mjs` 19/19 (inclui 3 novos: normalização, persistência+escopo+leitura por vínculo, cadastro sem WhatsApp) e `assistant-chat.test.mjs` 6/6, rodados localmente com dependências da branch; 1 teste pré-existente de CRM ficou fora por exigir `current-worker.js` completo no checkout parcial (não relacionado). Sintaxe dos arquivos alterados conferida.
- Pendências: disparo Messenger→WhatsApp, retorno WhatsApp→Messenger, anexo transitório, player/gravação de áudio (desenhados na PR); decisões de Rafael: campo obrigatório ou opcional no cadastro, sessão de agentes por agente (recomendado) ou compartilhada, prefixo de origem, expiração do áudio recebido. Próximo passo: revisão cruzada (Codex/Claude) e decisões acima; publicação só após equivalência v812, testes verdes, workflow de segurança do commit exato e OK expresso de Rafael.
- Rodada 2026-12-18 20:35 ET (Muse): Rafael decidiu construir sobre a cópia atual sem regressão e autorizou publicar ao terminar, condicionado a equivalência provada, testes verdes e rollback v812. Implementados disparo/retorno/anexo-passagem/áudio (módulo novo `assistant-messenger-whatsapp.js`, ganchos em `portal-message-send.js`/`assistant-chat.js`, UI anexo+gravação) com decisões reversíveis: campo opcional, sessão por agente, origem discreta, áudio recebido expira em 7 dias. Testes novos 4/4 + assistant-chat 6/6; assistants 18/19 (ENOENT current-worker.js no checkout parcial, pré-existente). NÃO publicado: equivalência de artefato×v812 não provada (PR #25), repasse de `input.attachment` em `current-worker.js` pendente, ponte sem bytes de áudio recebido e sessão por agente ainda só do Rafael. Publicar nessas condições poderia regredir, contra a ordem de Rafael. Rollback pronto: republicar v812. Estado: preparado/em análise, aguardando equivalência + revisão cruzada.
