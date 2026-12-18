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
