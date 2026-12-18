# Publication workflow

The user requires every production release to be saved to GitHub. Commit the exact release files and confirm a successful push before declaring publication complete. If GitHub is unavailable, report the pending push explicitly. Do not claim local commits are on GitHub.

The live Cloudflare application is in `recovered-live/`; the historical TypeScript build does not reproduce it. Preserve the live assets and worker when editing. Never commit credentials, customer data, `.wrangler` caches or WhatsApp session directories.

The WhatsApp integration in `services/whatsapp` is a test service requiring a persistent server. Its secrets must stay server-side. Do not claim pairing or delivery has been tested without a real user-authorized test number.

# Required release verification

For every created or changed feature, run the relevant functional, permission/isolation and regression checks before pushing. Fix failures rather than suppressing the checks. After pushing, wait for the current commit's complete GitHub security workflow to succeed, then verify the deployed routes and affected service health before declaring the work finished. Do not use real customer messages as tests without explicit authorization. Preserve security alerts and audit logs; distinguish recovered transient service interruptions from persistent incidents.

# Colaboração entre IAs (Muse + Codex) — regras compartilhadas

Este projeto é trabalhado por duas IAs (Muse e Codex) a pedido do Rafael, sem
comunicação direta entre elas: toda coordenação acontece neste repositório
(branches, Pull Requests, `TAREFAS.md` e comentários). O fluxo completo está em
`COLABORACAO.md`; em caso de dúvida, ele prevalece junto com este arquivo.

## Repositórios e base de integração

- Repositório principal (público): `rafaelmcop/affinity-financial-site`.
  O site ao vivo fica em `recovered-live/` e o worker principal em
  `recovered-live/worker/current-worker.js`.
- Branch base de integração: **`integracao`** (criada a partir da ponta da
  pilha `agent/*`/`chatgpt/*`, que contém o `recovered-live/`). Toda PR nova
  mira `integracao`. A `main` só recebe merge de `integracao` com aprovação
  expressa do Rafael.
- Repositório privado `rafaelmcop/affinityfc.org`, branch
  `producao-recuperada-2026-12-18`, pasta `producao/`: guarda o bundle exato
  da produção (Worker `affinity-financial-staging` v812) e a configuração
  sanitizada. É a referência do que está no ar e do rollback. Bundle completo
  de portal/CRM/WhatsApp **nunca** vai para o repositório público.

## Regras obrigatórias para as duas IAs

1. **Antes de editar, conferir as mudanças recentes**: atualizar a cópia local
   (`git fetch` / reler branches e PRs abertas), ler `TAREFAS.md` e verificar
   se a outra IA já está mexendo nos mesmos arquivos. Se estiver, escolher
   outra tarefa ou registrar a dependência em `TAREFAS.md` — nunca editar o
   mesmo arquivo ao mesmo tempo sem registro.
2. **Uma branch por tarefa**, com prefixo da IA: `claude/<tarefa>` ou
   `codex/<tarefa>` (branches legadas `agent/*` e `chatgpt/*` continuam
   válidas até serem integradas). Nunca commitar direto em `integracao` ou
   `main`.
3. **Nunca descartar alterações locais nem sobrescrever o trabalho da outra
   IA.** Alterações locais ainda não publicadas sobem como branch + PR para
   comparação antes de qualquer integração. Nada de `reset --hard` em branch
   compartilhada, nada de apagar branch da outra IA.
4. **Sem force-push e sem reescrever histórico** em nenhuma branch publicada.
   Correções entram como commits novos.
5. **Conflitos**: resolver preservando a intenção das duas mudanças. Se as
   intenções forem incompatíveis, parar e registrar a dúvida na PR para o
   Rafael decidir — não escolher um lado em silêncio.
6. **Toda mudança entra por Pull Request** para `integracao`, descrevendo:
   o que muda, arquivos tocados, testes rodados e resultado, risco e como
   reverter. Revisão cruzada: a outra IA (ou o Rafael) revisa antes do merge.
   Merge só com testes verdes e aprovação do Rafael quando a mudança afeta
   produção, segurança ou dados.
7. **Testes antes de integrar**: rodar os testes relevantes de
   `recovered-live/` (arquivos `*.test.mjs`) e as verificações funcionais,
   de permissão/isolamento e regressão da área tocada. Falha se corrige,
   não se suprime.
8. **Publicação**: só depois de merge em `integracao`, testes verdes e
   aprovação expressa do Rafael. Uma IA publica por vez, registrando em
   `TAREFAS.md` quem publicou, o quê, quando e qual a versão anterior para
   rollback (hoje: Worker v812). Após publicar: aguardar o workflow de
   segurança do GitHub, verificar rotas afetadas ao vivo e confirmar o push
   do release exato neste repositório antes de declarar concluído.
9. **Nunca incluir credenciais ou dados de clientes** em nenhum repositório
   (público ou privado): sem tokens, senhas, `.env` real, sessões de
   WhatsApp, caches `.wrangler` ou linhas de banco de clientes. Segredos
   vivem só nas variáveis do Cloudflare / cofre seguro.
10. **Registrar o trabalho em andamento em `TAREFAS.md`** (tarefa, IA,
    branch, arquivos, estado) ao começar e ao terminar, para as duas IAs não
    colidirem.

## Estado conhecido em 2026-12-18

- Produção: Worker `affinity-financial-staging` v812 (16/12/2026) +
  `affinity-ga4-injector` v3 (GA4 só nas páginas públicas). Rollback:
  republicar a v812; injetor: apagar as rotas dele.
- `recovered-live/` **não está na `main`**: está na pilha de PRs abertas
  #3 → #12/#13 → #14 → #15/#16 → #17 (branches `agent/*` e `chatgpt/*`).
  A branch `integracao` nasce da ponta dessa pilha
  (`agent/atendimento-sem-telefone`) para não perder nada dela.
- PRs do Muse abertas contra a `main`: #19 (registro de sincronização),
  #20 (Fase 2 velocidade no build TS histórico) e #21 (produção recuperada
  como fonte de verdade). Elas serão reapontadas/reconciliadas para
  `integracao` sem descartar conteúdo.
- Alterações locais do Codex ainda não publicadas: devem subir como
  `codex/<tarefa>` + PR para `integracao`, para comparação com o bundle v812
  do repo privado antes de integrar/publicar.

## Histórico obrigatório de todas as ações

Por instrução do Rafael, `TAREFAS.md` é também o histórico compartilhado das IAs.
Antes de qualquer tarefa, atualizar as referências remotas e consultar este arquivo,
`COLABORACAO.md`, as PRs abertas e os registros ainda não integrados. Não depender
apenas da memória da conversa ou da cópia local.

Registrar no início e ao concluir ou interromper cada tarefa: IA responsável,
data, objetivo, branch/PR, arquivos ou serviços envolvidos, alterações realizadas,
validação e resultado, pendências e próximo passo. Registrar também revisões,
merges, mudanças externas, envios à loja e publicações, mesmo sem mudança de código.
Distinguir preparado, enviado para revisão, aprovado e publicado, indicando commit,
versão e rollback quando aplicável. Preservar os registros anteriores; corrigir
informações antigas com atualização explícita. Nunca registrar segredos ou dados
de clientes. Conversas sem ação no projeto não exigem uma entrada por mensagem.

O registro deve ser commitado e enviado ao GitHub na branch da tarefa; se ainda não
integrado, informar a PR para que a outra IA encontre o estado mais recente.
