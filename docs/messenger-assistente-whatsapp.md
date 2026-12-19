# Messenger do agente ↔ WhatsApp da assistente — desenho

Pedido de Rafael (2026-12-18 20:15 ET): no Messenger interno do portal de
agentes, quando o agente mandar mensagem para a assistente dele, ela vai
direto ao WhatsApp dela; se ela responder no WhatsApp, a resposta chega
também no Messenger do portal. **Somente a assistente vinculada ao agente**
tem essa integração. O agente também quer **enviar arquivos** por ali.

Estado: **preparado/em análise**. Nada implementado, nenhum deploy.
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

### 1. Número da assistente (pré-requisito)

Adicionar `whatsappPhone` a `portalAssistants` (migração aditiva), editável
na ficha da assistente pelo agente/admin, validado (8–15 dígitos, DDD).
Alternativa: derivar do status da sessão WhatsApp dela — mais frágil
(sessão pode cair/trocar) e mistura identidade; cadastro explícito é a
fonte de verdade. Sem número cadastrado, a conversa fica só no Messenger
(com aviso discreto na UI).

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

- Nova tabela `portalMessageAttachments(id, messageId, objectKey, filename,
  mime, size, createdAt)`; arquivos em bucket R2 **privado** (não
  `PUBLIC_MEDIA`), download só autenticado e só para os dois participantes
  da conversa (checagem de vínculo a cada download).
- UI do Messenger: botão de anexo (upload multipart com limite de tamanho
  e lista de tipos: PDF, imagens, documentos comuns; validar bytes como
  em `recruitment-media.js`). Ao enviar para a assistente, o arquivo vai
  ao WhatsApp dela pela ponte (mídia/documento com legenda = texto da
  mensagem). Limites do WhatsApp/ponte respeitados com erro claro.
- Arquivo recebido dela no WhatsApp: baixar da ponte, guardar no R2
  privado e anexar à mensagem espelhada no Messenger.
- Retenção/exclusão: definir prazo e o que acontece ao apagar a mensagem
  (soft delete atual) — decisão de Rafael (arquivos de clientes podem
  passar por aqui; privacidade manda reter pouco e nunca expor link
  público).

### 5. Permissões e isolamento

- Hoje o WhatsApp de agentes é só do Rafael. Para valer para qualquer
  agente, cada agente precisaria da própria sessão/número de agentes —
  mudança grande. **Fase 1: só Rafael ↔ assistente dele** (Beatriz),
  usando a sessão atual. Generalizar depois, se Rafael quiser.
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

1. Número de WhatsApp da Beatriz: cadastrar na ficha dela (recomendado) —
   ele confirma o número no cadastro.
2. Escopo fase 1 só Rafael↔Beatriz, ou já desenhar para todos os agentes
   (exige sessão de agentes por agente)?
3. Prefixo de origem no WhatsApp dela ("Portal Affinity — Rafael:") ou
   mensagem limpa?
4. Arquivos: tipos e tamanho máximo; retenção (ex.: 90 dias) e apagar
   junto com a mensagem?
5. Áudio dela no WhatsApp: só anexar no Messenger ou também transcrever?

## Implementação (quando aprovada)

Branch própria a partir de `integracao` atualizada; arquivos reservados no
`TAREFAS.md`. Testes: unitários de vínculo/idempotência/dedupe, isolamento
entre agentes, permissão de download, e teste de transporte com número de
teste autorizado. Revisão cruzada antes de merge; publicação somente após
equivalência v812, workflow de segurança verde no commit exato e OK
expresso de Rafael, com rollback registrado.
