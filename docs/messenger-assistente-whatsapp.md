# Messenger do agente ↔ WhatsApp da assistente — desenho

Pedido de Rafael (2026-12-18 20:15 ET): no Messenger interno do portal de
agentes, quando o agente mandar mensagem para a assistente dele, ela vai
direto ao WhatsApp dela; se ela responder no WhatsApp, a resposta chega
também no Messenger do portal. **Somente a assistente vinculada ao agente**
tem essa integração. O agente também quer **enviar arquivos** por ali.

Estado: **preparado/em análise**. Campo de WhatsApp na ficha implementado na
branch (ver §1); disparo/retorno/arquivos/áudio desenhados, pendentes.
Nenhum deploy.
Publicação só após equivalência recovered-live × v812 (PR #25), testes
verdes, revisão cruzada e OK expresso de Rafael.

## Como funciona hoje (investigação 2026-12-18, branch `integracao`)

- **Messenger interno**: UI em `recovered-live/public/internal-messenger.js`;
  APIs `crm.internalMessages`, `crm.sendInternalMessage`,
  `crm.markInternalMessagesRead`, `crm.internalUnreadCount`,
  `crm.deleteInternalMessage` em `worker/current-worker.js`. Mensagens em
  D1 `portalMessages(id, senderEmail, recipientEmail, body, sentAt, readAt,
  deletedAt, deletedBy, senderMode)` — **só texto, sem anexos**.
  Idempotência de envio em `worker/portal-message-send.js`
  (`portalMessageRequests`, requestId + hash do corpo).
- **Vínculo agente↔assistente**: `portalAssistants` +
  `assistantAgentAccess(assistantId, owner, permissionsJson, active)`;
  `linkedChatAssistants(env, owner)` e `canChatWithPeer` em
  `worker/assistant-chat.js` já limitam o chat às assistentes vinculadas
  (e agentes aprovados). A assistente responde pelo portal de assistentes
  (`assistantChat`, modo `assistant`). **`portalAssistants` não tem
  telefone** — hoje não há número de WhatsApp cadastrado da assistente.
  Ela tem WhatsApp próprio conectável por QR no portal de assistentes
  (`worker/assistant-whatsapp-page.js`), mas o número dessa sessão não é
  persistido na ficha dela.
- **WhatsApp de agentes** (`worker/agent-team-whatsapp.js`): ponte
  (`WHATSAPP_BRIDGE_URL` + `WHATSAPP_RELAY`, HMAC) com sessão separada do
  WhatsApp de clientes; hoje **liberado só para Rafael**
  (`agentTeamWhatsappAllowed`). Envio de texto: `sendAgentTeamWhatsapp`
  (`/send`, requestId, recibos anti-duplicação via
  `meeting-send-transport.js`). Leitura de recebidas:
  `readAgentTeamAudit` (`/audit`, cursor) + sincronização em
  `worker/agent-team-replies.js` para `agentTeamInbound` (dedupe por id,
  payload criptografado, casa telefone→diretório de agentes).
- **Arquivos/mídia**: a ponte suporta mídia (`services/whatsapp/send.mjs`,
  `MessageMedia`, documento para não-imagem/áudio/vídeo) e a auditoria
  devolve `mime`, `filename`, `mediaKind`, `mediaState`
  (`services/whatsapp/audit.mjs`). No Worker, upload para R2 já existe
  (`PUBLIC_MEDIA`, ex. `worker/recruitment-media.js`, com validação de
  bytes). O Messenger, porém, não tem tabela de anexos nem UI de upload.

## Desenho proposto

### 1. Número da assistente — IMPLEMENTADO na branch (2026-12-18)

Decisão de Rafael (20:29–20:30 ET): o campo fica na ficha do assistente,
junto de nome completo, e-mail, senha e permissões, e é pedido também no
cadastro de nova assistente, para todos os agentes — o portal não pergunta
toda vez, já dispara para o número guardado.

Implementado: coluna `whatsappPhone` em `portalAssistants` (migração
aditiva em `assistantsSchema`), campo "WhatsApp da assistente" no diálogo
de cadastro/edição (`assistant-management.html/.js`, vale para agente e
Admin), validação/normalização server-side
(`normalizeAssistantWhatsappPhone`: vazio = integração desligada sem travar
o cadastro; EUA sem código ganha +1; Brasil DDD+celular ganha +55; com
`+`/`00` aceita internacional 8–15 dígitos; inválido = erro sem ecoar o
número). Persistência no mesmo cadastro (criar, editar, converter,
reativar). Isolamento: número visível/editável só para Admin e agente
responsável (owner); outro agente vinculado vê apenas "WhatsApp
cadastrado" e não altera (mesma regra do cadastro compartilhado). Número
fora de logs e do `TAREFAS.md`. Leitura pelo fluxo:
`assistantWhatsappTarget(env, owner, peerEmail)` em
`worker/assistant-chat.js` — só retorna se houver vínculo ativo daquele
agente com aquela assistente e número cadastrado; sem número, conversa
fica só no portal. Testes em `assistants.test.mjs` (normalização,
persistência, escopo owner/admin/outro agente, inválido, vazio desliga).

Pergunta pendente para Rafael: o campo deve ser **obrigatório** no
cadastro de nova assistente? Por ora é opcional (vazio desliga a entrega
no WhatsApp, sem travar o cadastro) — não presumido.

### 2. Envio Messenger → WhatsApp

Em `crm.sendInternalMessage` (modo agent), após `savePortalMessage`:
se o destinatário for assistente vinculada ativa **e** tiver
`whatsappPhone`, enfileirar o envio pelo WhatsApp de agentes
(`sendAgentTeamWhatsapp` generalizado — ver §5) com `requestId` derivado
do id da `portalMessages` (idempotência ponta a ponta). Registrar em nova
tabela `portalMessageWhatsapp(messageId, direction, phone, status,
externalId, error, createdAt, updatedAt)` com estados
`pendente/enviado/falhou`. Falha no WhatsApp **não** desfaz a mensagem do
Messenger; a UI mostra "não entregue no WhatsApp" com opção de reenviar
(mesmo requestId, sem duplicar). Prefixo de origem opcional no texto
(ex.: "💬 Portal Affinity — Rafael:") para ela saber que veio do portal
(decisão de Rafael).

### 3. Retorno WhatsApp → Messenger

Reaproveitar a sincronização existente (`agentTeamReplies`): ao ler
recebidas no WhatsApp de agentes, se o telefone casar **exatamente** com
`whatsappPhone` de uma assistente vinculada ativa, inserir em
`portalMessages(senderEmail=assistente, recipientEmail=agente dono do
vínculo, body, senderMode='assistant')` com dedupe pelo id externo
(tabela do §2, `direction='in'`, UNIQUE externalId). Telefone que casa com
mais de uma assistente/agente: não entregar automaticamente; registrar
para resolução manual (mesma cautela do diretório atual). Áudio recebido:
registrar como anexo (§4) ou, no mínimo, "[áudio recebido no WhatsApp]"
com link — nunca transcrever sem pedido.

### 4. Arquivos nos dois sentidos

- **Decisão de Rafael (20:30 ET): arquivo NÃO fica salvo no portal nem tem
  retenção longa** — fica salvo no WhatsApp da pessoa (serviço padrão do
  WhatsApp); PDF/documento que importa já fica na ficha quando for o caso.
  Anexo no Messenger é só **passagem** para o WhatsApp da assistente:
  armazenamento temporário mínimo só para o envio (ex.: objeto temporário
  privado ou memória/stream), **apagado logo após a entrega confirmada**
  (e em caso de falha, após o reenvio manual ou prazo curto de expiração),
  sem link público em nenhum momento. No Messenger fica só o registro da
  mensagem ("arquivo enviado: nome"), sem o arquivo para baixar depois.
- UI do Messenger: botão de anexo (upload multipart com limite de tamanho
  e lista de tipos: PDF, imagens, documentos comuns; validar bytes como
  em `recruitment-media.js`). Ao enviar para a assistente, o arquivo vai
  ao WhatsApp dela pela ponte (mídia/documento com legenda = texto da
  mensagem). Limites do WhatsApp/ponte respeitados com erro claro.
- Arquivo recebido dela no WhatsApp: espelhar a mensagem no Messenger com
  nome/tipo; o arquivo em si fica no WhatsApp dela (sem cópia duradoura no
  portal), salvo o áudio do §4.1, que precisa tocar no Messenger.
- Retenção: nenhuma retenção duradoura de anexos (decisão acima); tipos e
  tamanho máximo seguem limitados pelo WhatsApp/ponte, com erro claro.

### 4.1 Áudio nos dois sentidos (decisão de Rafael, 20:30 ET)

- **Recebido**: áudio que a assistente mandar no WhatsApp aparece no
  Messenger do portal com **player** para o agente escutar direto ali.
  Isso exige guardar o áudio ao menos temporariamente de forma privada e
  autenticada (só os dois participantes), com expiração curta — exceção
  mínima à regra de não reter, só para reprodução; prazo exato a definir
  com Rafael. Sem transcrição (não pedida).
- **Enviado**: botão de **gravar áudio no Messenger** (MediaRecorder no
  navegador), prévia/ouvir antes de enviar, e envio como mensagem de voz
  ao WhatsApp dela pela ponte; no portal fica o registro da mensagem, sem
  retenção duradoura do arquivo após a entrega.
- Formatos: gravar em opus/webm ou mp4 conforme o navegador e converter
  se a ponte/WhatsApp exigir (PTT/ogg-opus); validar tamanho/duração.

### 5. Permissões e isolamento

- **Decisão de Rafael (20:30 ET): a função é para TODOS os agentes**, não
  só ele. Cada agente conversa pelo chat do portal com a própria
  assistente e a mensagem chega no chat do portal dela **e** no WhatsApp
  dela (porque às vezes ela não está online) — entrega dupla.
- Ponto de atenção técnico: hoje o WhatsApp de agentes (ponte) é uma
  sessão só, do Rafael. Para todos os agentes há dois caminhos:
  (a) **sessão por agente** — cada agente conecta o próprio número de
  agentes (QR), o disparo sai do número dele e a resposta dela volta para
  essa sessão; isolamento natural, mas exige conectar/manter N sessões e
  cada agente ter número disponível; (b) **sessão compartilhada** da
  Affinity disparando para todas as assistentes — mais simples de operar,
  mas a assistente recebe de um número central (não do agente), respostas
  precisam casar telefone→assistente→agente sem vazar entre agentes, e
  uma assistente vinculada a dois agentes fica ambígua no retorno.
  Recomendação técnica: (a) sessão por agente, reaproveitando o mecanismo
  de sessão por usuário que já existe para assistentes/afiliados, com
  fila/status por agente; (b) só como transição, com prefixo de origem
  obrigatório e retorno só quando o casamento for único. **Decisão de
  Rafael pendente** entre (a) e (b) — não presumida; o campo na ficha e a
  leitura por vínculo já servem aos dois caminhos.
- A integração só dispara para destinatário que é assistente vinculada
  ativa do remetente (`assistantAgentAccess`); conversa agente↔agente e
  admin continuam só no Messenger, como pedido ("somente a assistente").
- Nunca cruzar agentes: telefone da assistente só recebe do agente dono do
  vínculo; resposta dela só entra na conversa desse agente.
- Sem credenciais/dados de clientes em logs; corpo das mensagens fora de
  logs de erro (só ids/status).

### 6. Anti-duplicação e origem

- Saída: requestId estável por mensagem + recibos existentes da ponte.
- Entrada: UNIQUE(externalId) + cursor existente; reprocessar não duplica.
- Eco: mensagem enviada pelo portal aparece na auditoria como `sent` —
  ignorar `direction='sent'` no retorno (já é o comportamento atual).
- Origem visível: selo na UI ("via WhatsApp") nas mensagens espelhadas e,
  se Rafael aprovar, prefixo no texto que chega ao WhatsApp dela.

## Riscos

- **Botão de envio do WhatsApp de agentes sem reação** (observado
  16–18/12 na UI de avisos): o caminho programático (`/send` via ponte)
  é outro, mas precisa de teste real autorizado com número de teste antes
  de valer — sem usar mensagens reais de clientes como teste (AGENTS.md).
- Sessão do WhatsApp de agentes cair: mensagens ficam `pendente/falhou`
  no Messenger com reenvio manual; nada se perde.
- Troca de número da assistente: cadastro desatualizado entrega para a
  pessoa errada — mitigar com confirmação ao cadastrar e exibição do
  número mascarado na conversa.
- Arquivos grandes/tipos recusados pelo WhatsApp: validar antes e avisar.
- Privacidade: arquivos podem conter dados de clientes — R2 privado,
  download autenticado, retenção curta, sem link público.

## Decisões de Rafael

1. ~~Número na ficha~~ — decidido e implementado (campo na ficha e no
   cadastro, para todos os agentes). Pendente: campo obrigatório ou
   opcional no cadastro? (hoje opcional; vazio desliga)
2. ~~Escopo~~ — decidido: todos os agentes, entrega dupla portal+WhatsApp.
   Pendente técnico: sessão de WhatsApp de agentes por agente (recomendado)
   ou sessão compartilhada da Affinity?
3. Prefixo de origem no WhatsApp dela ("Portal Affinity — Rafael:") ou
   mensagem limpa? (obrigatório se a sessão for compartilhada)
4. ~~Arquivos/retenção~~ — decidido: anexo é só passagem, sem retenção
   duradoura no portal; fica no WhatsApp da pessoa.
5. ~~Áudio~~ — decidido: player no Messenger para áudio recebido e
   gravação no Messenger para enviar; sem transcrição. Pendente: prazo de
   expiração do áudio recebido guardado só para reprodução.

## Implementação (quando aprovada)

Branch própria a partir de `integracao` atualizada; arquivos reservados no
`TAREFAS.md`. Testes: unitários de vínculo/idempotência/dedupe, isolamento
entre agentes, permissão de download, e teste de transporte com número de
teste autorizado. Revisão cruzada antes de merge; publicação somente após
equivalência v812, workflow de segurança verde no commit exato e OK
expresso de Rafael, com rollback registrado.

## Implementação sobre a cópia atual — 2026-12-18 20:35 ET

Decisão de Rafael: fazer a partir do atual, sem regredir nada; publicação
autorizada ao terminar ("assim que terminar pode publicar"), condicionada a
equivalência/não-regressão provada, testes verdes e rollback v812 pronto.

Implementado nesta branch:
- `worker/assistant-messenger-whatsapp.js` (novo): disparo
  Messenger→WhatsApp da assistente vinculada (sessão por agente
  `agent-team-<hash>`, origem discreta "💬 Portal Affinity", anexo só
  passagem sem retenção, falha registrada sem perder a mensagem) e retorno
  WhatsApp→Messenger (auditoria da sessão do agente, casamento único de
  telefone com assistente vinculada a ele, dedupe por externalId, áudio
  guardado temporariamente p/ player quando a ponte entrega os bytes).
- Gancho em `worker/portal-message-send.js`: `savePortalMessage` em modo
  `agent` dispara após gravar (retorna o id); modo `assistant`/`admin` não
  dispara. Gancho em `worker/assistant-chat.js`: `chatSummaries` sincroniza
  o retorno (falha da ponte não quebra o Messenger).
- UI `public/internal-messenger.js`: botão de anexo e gravação de áudio
  (MediaRecorder), envio como `attachment` no mesmo RPC.
- Testes `assistant-messenger-whatsapp.test.mjs` (4) + `assistant-chat`
  (6) verdes; `assistants.test.mjs` 18/19 (1 falha ENOENT
  `current-worker.js` ausente no checkout parcial, pré-existente).

Decisões técnicas reversíveis adotadas sem travar: campo opcional, sessão
por agente, origem discreta, expiração do áudio recebido em 7 dias.

Pendências honestas antes de publicar:
1. `crm.sendInternalMessage` em `worker/current-worker.js` precisa repassar
   `input.attachment` a `savePortalMessage` (arquivo grande demais p/ o
   conector baixar/editar nesta rodada) — sem isso, texto dispara, anexo
   ainda não chega ao servidor.
2. Player do áudio recebido depende de a ponte (`services/whatsapp`)
   entregar os bytes na auditoria; hoje ela devolve só metadados
   (mime/filename/mediaKind). Sem bytes, fica "[áudio recebido no WhatsApp]".
3. Sessão por agente exige cada agente conectar o próprio WhatsApp de
   agentes (QR); hoje só a sessão do Rafael existe.
4. Equivalência artefato×v812 (build wrangler + diff + assets + deploy de
   teste) continua pendente na PR #25; publicar do repo sem isso pode
   regredir — exatamente o que Rafael proibiu. Rollback pronto: republicar
   a v812 (bundle no repo privado).
