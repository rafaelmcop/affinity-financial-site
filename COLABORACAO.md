# Colaboração Muse + Codex — Affinity Financial

Documento criado em 2026-12-18 a pedido do Rafael. As duas IAs (Muse e
Codex) trabalham neste projeto **sem comunicação direta**: toda coordenação
acontece pelo GitHub (branches, Pull Requests, comentários) e pelo arquivo
`TAREFAS.md`. As regras resumidas e obrigatórias estão no `AGENTS.md` da
raiz; este documento explica a organização completa.

## 1. Repositório e branch base de integração

- **Repositório principal (público):**
  https://github.com/rafaelmcop/affinity-financial-site
  - Site ao vivo: `recovered-live/`
  - Worker principal: `recovered-live/worker/current-worker.js`
  - Build TypeScript histórico na raiz (`client/`, `server/`, `worker/`):
    **não reproduz** o site ao vivo; não publicar a partir dele.
- **Branch base de integração: `integracao`**
  https://github.com/rafaelmcop/affinity-financial-site/tree/integracao
  - Criada a partir de `agent/atendimento-sem-telefone`, a ponta da pilha de
    branches que contém o `recovered-live/` (PRs #3, #12, #13, #14, #15,
    #16 e #17, ainda abertas e empilhadas).
  - Toda PR nova mira `integracao`. A `main` só recebe merge de `integracao`
    com aprovação expressa do Rafael, depois que a pilha estiver reconciliada.
- **Repositório privado (referência de produção e rollback):**
  https://github.com/rafaelmcop/affinityfc.org — branch
  `producao-recuperada-2026-12-18`, pasta `producao/`, com o bundle exato do
  Worker em produção (`affinity-financial-staging` v812, 16/12/2026),
  configuração sanitizada e inventário. O bundle completo (portal/CRM/
  WhatsApp) fica só no privado, nunca no público.

### Por que `integracao` e não `main`

Em 2026-12-18, a `main` **não contém** `recovered-live/` nem `AGENTS.md` —
eles vivem na pilha `agent/*`/`chatgpt/*`. Integrar direto na `main` hoje
exigiria mergear a pilha inteira de uma vez, sem revisão por partes.
`integracao` nasce da ponta da pilha (nada se perde), recebe as PRs das duas
IAs e, quando estiver estável e aprovada pelo Rafael, entra na `main`.

## 2. Como o código atual e as mudanças das duas IAs entram sem perder nada

1. **Pilha existente do Codex/ChatGPT** (PRs #3, #12–#17): permanece aberta e
   intacta. `integracao` já contém o conteúdo dela por ter nascido da ponta.
   As PRs empilhadas podem ser fechadas como "incorporadas em `integracao`"
   somente depois que o Rafael confirmar, com referência cruzada — nunca
   apagar branches sem essa confirmação.
2. **Alterações locais do Codex ainda não publicadas**: sobem como branch
   `codex/<tarefa>` + PR para `integracao`, mesmo que incompletas (marcar
   como draft). Antes de integrar, comparar com:
   - a ponta atual de `integracao` (o que já está no repo), e
   - o bundle v812 do repo privado (o que está no ar),
   registrando na PR as divergências encontradas. Nada é integrado sem essa
   comparação.
3. **Mudanças do Muse já abertas contra a `main`** (PRs #19, #20, #21):
   serão reapontadas para `integracao` ou recriadas a partir dela,
   preservando o conteúdo; a PR #20 (code-splitting do build TS) só faz
   sentido se o build TS voltar a ser usado — fica registrada, sem merge
   automático.
4. **Produção (Cloudflare)**: a referência do que está no ar é o bundle v812
   no repo privado. Qualquer divergência entre `recovered-live/` e a v812
   deve ser registrada em `TAREFAS.md`/PR antes de publicar — publicar nunca
   pode regredir rotas (`/assistentes/`, `/preencher-aplicacao`,
   `/minha-apolice`, landings) nem perder bindings (R2, e-mail, relay de
   WhatsApp).
5. **Nada é descartado**: sem `reset --hard` em branch compartilhada, sem
   apagar branch da outra IA, sem force-push, sem reescrever histórico.
   Correção = commit novo. Conflito = preservar a intenção dos dois lados;
   se incompatível, registrar a dúvida na PR para o Rafael decidir.

## 3. Branches, Pull Requests e integração

- **Uma branch por tarefa**, a partir de `integracao` atualizada:
  - Muse: `claude/<tarefa>`
  - Codex: `codex/<tarefa>`
  - Branches legadas `agent/*` e `chatgpt/*` seguem válidas até a
    reconciliação da pilha.
- **Antes de criar a branch**: conferir mudanças recentes (fetch, PRs
  abertas, `TAREFAS.md`) para não duplicar trabalho nem tocar nos mesmos
  arquivos que a outra IA.
- **PR para `integracao`** com: resumo do que muda e por quê, arquivos
  tocados, testes rodados e resultado, risco, como reverter, e registro
  correspondente em `TAREFAS.md`.
- **Revisão cruzada**: a outra IA revisa (comentários na PR) ou o Rafael
  aprova. Quem escreveu não mergeia a própria PR sem revisão quando a
  mudança toca produção, segurança ou dados.
- **Merge**: somente com testes verdes e, nos casos acima, aprovação do
  Rafael. Método: merge commit ou squash conforme o tamanho — nunca
  reescrever a branch da outra IA. Depois do merge, atualizar `TAREFAS.md`.
- **Atualizar branch atrasada**: merge de `integracao` na branch da tarefa
  (nunca rebase com force-push em branch publicada).

## 4. Registro de tarefas em andamento

Arquivo **`TAREFAS.md`** na raiz deste repositório (escolhido em vez de
issues porque fica versionado junto do código, visível nas duas cópias
locais e revisável em PR). Regras:

- Ao **começar** uma tarefa: adicionar linha com tarefa, IA, branch,
  arquivos que pretende tocar e estado `em andamento` — idealmente num
  commit pequeno na própria branch da tarefa, e a linha entra em
  `integracao` junto do merge; para tarefas longas, abrir PR draft cedo
  para a outra IA enxergar a reserva de arquivos.
- Ao **terminar/pausar**: atualizar o estado (`em revisão`, `integrada`,
  `publicada`, `pausada — motivo`).
- Se os arquivos de uma tarefa nova cruzam com uma linha `em andamento` da
  outra IA: não editar ao mesmo tempo; registrar a dependência e escolher
  outra frente ou aguardar.

## 5. AGENTS.md compartilhado

Sim: `AGENTS.md` na raiz, preservando as instruções já existentes
(workflow de publicação e verificação obrigatória, escritas pelo lado do
Codex/ChatGPT) e acrescentando a seção de colaboração entre IAs. As duas IAs
devem lê-lo antes de qualquer tarefa neste repositório. Mudanças no
`AGENTS.md` também entram por PR revisada.

## 6. Testes, aprovação e publicação

- **Testes**: rodar os testes relevantes de `recovered-live/` (`*.test.mjs`)
  e as verificações funcionais, de permissão/isolamento e regressão da área
  tocada, antes de pedir merge. Aguardar o workflow de segurança do GitHub
  do commit. Falha se corrige, não se suprime. Sem usar mensagens reais de
  clientes como teste sem autorização expressa.
- **Aprovação**: merge em `integracao` com revisão cruzada; mudanças que
  afetam produção, segurança ou dados precisam também do OK do Rafael.
  Merge de `integracao` para `main`: só com aprovação expressa do Rafael.
- **Publicação (deploy no Cloudflare)**: somente após merge em `integracao`,
  testes verdes e aprovação expressa do Rafael para aquela publicação.
  - **Uma IA publica por vez.** Quem publica registra em `TAREFAS.md`:
    o quê, quando, a partir de qual commit e qual a versão anterior para
    rollback (hoje: Worker v812; injetor GA4 v3, reversível apagando as
    rotas dele).
  - Antes de publicar: backup/registro da versão vigente e plano de
    rollback de um passo.
  - Depois de publicar: verificar ao vivo as rotas afetadas (públicas 200
    com GA4; portais redirecionando para login sem GA4; aplicação/apólice
    200), aguardar o workflow de segurança e confirmar que o release exato
    está commitado e pushed neste repositório antes de declarar concluído.
    Se algo falhar, reverter imediatamente e registrar.
  - Responsável padrão por publicar: a IA que fez a mudança, salvo o Rafael
    designar a outra. Ninguém publica a partir de branch de tarefa, de
    cópia local não commitada ou do build TS histórico.

## 7. Garantias (pedidas pelo Rafael)

- Conferir as mudanças recentes antes de editar. ✔ (seções 3 e 4)
- Trabalhar em branches separadas por tarefa. ✔ (seção 3)
- Não descartar alterações locais nem sobrescrever o trabalho da outra IA.
  ✔ (seção 2)
- Resolver conflitos preservando a intenção das duas mudanças. ✔ (seção 2)
- Não usar force-push nem reescrever o histórico. ✔ (seções 2 e 3)
- Revisar e testar antes de integrar e publicar. ✔ (seções 3 e 6)
- Nunca incluir credenciais ou dados de clientes no repositório. ✔
  (vale para público e privado; segredos só nas variáveis do Cloudflare)

## Estado em 2026-12-18 (evidências da inspeção)

- `main` (público): build TS histórico + SEO/GA4 da PR #18 mergeada; sem
  `recovered-live/`, sem `AGENTS.md`.
- Pilha aberta: PR #3 `agent/personalizar-mensagens-agentes` → `main`;
  #12 `chatgpt/paginas-produtos` e #13 `chatgpt/seguranca` sobre #3;
  #14 `agent/corrigir-sincronizacao-portais` sobre #3; #15
  `agent/conector-safari-mobile` e #16 `agent/corrigir-acesso-aplicacoes`
  sobre #14; #17 `agent/atendimento-sem-telefone` sobre #16.
- `recovered-live/worker/current-worker.js` na ponta da pilha
  (`agent/atendimento-sem-telefone`): 2.493.946 bytes, ao lado de ~180
  módulos em `recovered-live/worker/`. O bundle baixado da produção v812
  tem 5.144.643 bytes (inclui assets embutidos no multipart), ou seja: são
  artefatos diferentes — a igualdade entre `recovered-live/` e a v812
  **ainda precisa ser demonstrada** por comparação (rotas, textos, bindings)
  antes de qualquer publicação a partir do repo.
- PRs do Muse: #19 `sincronizacao-producao-2026-12-18`, #20
  `fase2-velocidade`, #21 `producao-atual` — todas contra a `main`, a
  reconciliar para `integracao`.
- Repo privado `affinityfc.org`: sem PRs abertas; branch
  `producao-recuperada-2026-12-18` com `producao/` (bundle v812 em 4 partes,
  config sanitizada, injetor, inventário, README).
- Produção intacta nesta rodada: nenhuma publicação, nenhum merge.
