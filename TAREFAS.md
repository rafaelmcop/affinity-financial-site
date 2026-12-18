# Tarefas em andamento — Muse + Codex

Registro compartilhado para as duas IAs não trabalharem nos mesmos arquivos
ao mesmo tempo. Regras no `AGENTS.md` e no `COLABORACAO.md`.
Estados: `em andamento` · `em revisão` · `integrada` · `publicada` ·
`pausada — motivo`.

| Tarefa | IA | Branch / PR | Arquivos | Estado |
|---|---|---|---|---|
| Documentar colaboração entre IAs (AGENTS.md, COLABORACAO.md, TAREFAS.md) | Muse | `claude/docs-colaboracao-ias` → PR para `integracao` | `AGENTS.md`, `COLABORACAO.md`, `TAREFAS.md` | em revisão |
| Pilha recovered-live (personalizar mensagens, páginas de produtos, segurança, sincronização de portais, Safari mobile, acesso a aplicações, atendimento sem telefone) | Codex/ChatGPT | PRs #3, #12, #13, #14, #15, #16, #17 (branches `agent/*`, `chatgpt/*`) | `recovered-live/**`, `integrations/**`, `apps/affinity-mobile/**` | em revisão — conteúdo já incorporado na base `integracao`; fechar PRs só com OK do Rafael |
| Alterações locais ainda não publicadas | Codex | a subir como `codex/<tarefa>` + PR draft para `integracao` | a declarar na PR | pausada — aguardando subida para comparação com `integracao` e bundle v812 |
| Registro de sincronização da produção v812 | Muse | PR #19 (`sincronizacao-producao-2026-12-18`) | `docs/producao-2026-12-18.md` | em revisão — reconciliar para `integracao` |
| Fase 2 velocidade (code-splitting do build TS + plano) | Muse | PR #20 (`fase2-velocidade`) | `client/src/App.tsx`, `vite.config.ts`, `docs/fase2-velocidade.md` | pausada — build TS não reproduz o site ao vivo; sem merge automático |
| Produção recuperada como fonte de verdade (regras/rollback) | Muse | PR #21 (`producao-atual`) | `docs/producao-atual.md` | em revisão — reconciliar para `integracao` |
| Bundle+config da produção no repo privado | Muse | `affinityfc.org` branch `producao-recuperada-2026-12-18` | `producao/**` (repo privado) | integrada (referência de rollback) |
| Vídeos comprimidos (48,2 → 17,1 MB) nas mesmas URLs | Muse | sem branch — aguardando token R2 ou aprovação de upload fatiado | mídia R2 + injetor GA4 (Cloudflare) | pausada — produção intacta |
| Comparar `recovered-live/` com bundle v812 (equivalência) | a definir | `claude/` ou `codex/` + PR para `integracao` | somente leitura + relatório em `docs/` | não iniciada — pré-requisito para publicar a partir do repo |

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
