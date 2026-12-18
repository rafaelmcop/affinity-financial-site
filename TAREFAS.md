# Tarefas em andamento — Muse + Codex

Registro compartilhado para as duas IAs não trabalharem nos mesmos arquivos
ao mesmo tempo. Regras no `AGENTS.md` e no `COLABORACAO.md`.
Estados: `em andamento` · `em revisão` · `integrada` · `publicada` ·
`pausada — motivo`.

| Tarefa | IA | Branch / PR | Arquivos | Estado |
|---|---|---|---|---|
| Documentar colaboração entre IAs (AGENTS.md, COLABORACAO.md, TAREFAS.md) | Muse | PR #22 mergeada em `integracao` (346552b); reconciliação PR #24 (c538d4f); registro Codex PR #23 mergeada (7c35045) | `AGENTS.md`, `COLABORACAO.md`, `TAREFAS.md` | integrada |
| Pilha recovered-live (personalizar mensagens, páginas de produtos, segurança, sincronização de portais, Safari mobile, acesso a aplicações, atendimento sem telefone) | Codex/ChatGPT | PRs #3, #12, #13, #14, #15, #16, #17 (branches `agent/*`, `chatgpt/*`) | `recovered-live/**`, `integrations/**`, `apps/affinity-mobile/**` | em revisão — conteúdo já incorporado na base `integracao`; fechar PRs só com OK do Rafael |
| Alterações locais ainda não publicadas | Codex | cópia local não localizada (registro PR #23) | a declarar na PR de reconstrução | pausada — reconstruir em branches separadas; divisão proposta na PR #25, aceita pelo Codex |
| Registro de sincronização da produção v812 | Muse | PR #19 (`sincronizacao-producao-2026-12-18`) | `docs/producao-2026-12-18.md` | em revisão — reconciliar para `integracao` |
| Fase 2 velocidade (code-splitting do build TS + plano) | Muse | PR #20 (`fase2-velocidade`) | `client/src/App.tsx`, `vite.config.ts`, `docs/fase2-velocidade.md` | pausada — build TS não reproduz o site ao vivo; sem merge automático |
| Produção recuperada como fonte de verdade (regras/rollback) | Muse | PR #21 (`producao-atual`) | `docs/producao-atual.md` | em revisão — reconciliar para `integracao` |
| Bundle+config da produção no repo privado | Muse | `affinityfc.org` branch `producao-recuperada-2026-12-18` | `producao/**` (repo privado) | integrada (referência de rollback) |
| Vídeos comprimidos (48,2 → 17,1 MB) nas mesmas URLs | Muse | sem branch — aguardando token R2 ou aprovação de upload fatiado | mídia R2 + injetor GA4 (Cloudflare) | pausada — produção intacta |
| Comparar `recovered-live/` com bundle v812 (equivalência) | Muse (revisão Codex) | `claude/equivalencia-producao` → PR draft #25 para `integracao` | `EQUIVALENCIA-PRODUCAO.md`, `TAREFAS.md`, `docs/equivalencia/**` | em andamento — ajustes da revisão do Codex atendidos; equivalência funcional pendente; pré-requisito para publicar a partir do repo |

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

## Equivalência e reconstrução — Muse (2026-12-18)

- Tarefa: comparação `recovered-live/` × produção v812 e plano de reconstrução das alterações perdidas do Codex, aprovados por Rafael (merge #22/#23 + reconstrução; publicação NÃO aprovada).
- Branch: `claude/equivalencia-producao` (PR draft com `EQUIVALENCIA-PRODUCAO.md` + este registro). Arquivos reservados: `EQUIVALENCIA-PRODUCAO.md`, `TAREFAS.md`. Nenhum arquivo de código tocado.
- Resultado resumido: 199/199 módulos do bundle presentes no repo, rotas e bindings equivalentes; artefato byte a byte, hash de assets e testes de browser ainda pendentes — não publicar do repo ainda.
- Divisão proposta da reconstrução (detalhe no relatório): Codex assume preview PDF copiável, retenção criptografada e Field Training em branches `codex/*` separadas; Muse assume autocomplete de endereço (`claude/autocomplete-endereco`) e equivalência de artefato (`claude/equivalencia-artefato`). Aguardando revisão cruzada do Codex e OK de Rafael para merge de funcionalidade/publicação.
