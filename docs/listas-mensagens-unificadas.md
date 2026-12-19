# Desenho: tela única de mensagens com listas separadas (Equipe × WhatsApp)

Estado: **aprovado por Rafael em 2026-12-19 02:25 ET** ("Aprova o desenho, pode implementar").
Decisões adotadas: abas "Equipe"/"WhatsApp", aba inicial WhatsApp, tela antiga
`/agentes/whatsapp` mantida acessível por um tempo.

## O que Rafael pediu

- Deixar todo o WhatsApp num lugar só, mais fluido e fácil de usar.
- Separar a lista de agentes/equipe da lista geral do WhatsApp.
- A conversa da assistente vai direto também para o WhatsApp dela
  (ida e volta, como já funciona hoje).
- Mensagem do agente chega identificada com o nome do agente
  (ex.: "💬 Rafael Cunha"), nunca "Portal Affinity" — correção separada,
  já feita na mesma rodada.

## Proposta de tela

Uma tela só de mensagens no portal do agente, com duas abas:

### Aba "Equipe"
- Conversas internas: agentes e assistentes vinculadas.
- Assistente com WhatsApp cadastrado: selo "WhatsApp" na conversa;
  enviar aqui entrega no portal dela **e** direto no WhatsApp dela,
  saindo do WhatsApp do portal do próprio agente, com o nome dele.
  Resposta dela no WhatsApp volta para esta conversa.
- Assistente sem número cadastrado: selo "só portal" e atalho para
  cadastrar o número na ficha.
- Agente↔agente e Admin: só portal, como hoje (nunca WhatsApp).

### Aba "WhatsApp"
- Lista geral do WhatsApp do portal do agente: clientes e contatos.
- Mesma conversa, envio, anexo e áudio da tela atual de WhatsApp —
  nada muda no comportamento, só muda de lugar.
- Nenhuma automação nova de resposta a clientes é aberta por este desenho.

### Comum às duas abas
- Busca por nome/telefone e contador de não lidas **por aba**
  (não lida de cliente não se mistura com não lida da equipe).
- Identidade visual distinta por aba (cor do cabeçalho e selo na conversa:
  "Equipe" × "WhatsApp") para o agente saber de relance onde está antes
  de enviar — proteção contra mandar mensagem interna para cliente.
- Ao trocar de aba, a conversa aberta fecha (não carrega rascunho de uma
  aba para a outra).
- Anexo e gravação de áudio nas duas abas, como já existe no Messenger.

## Escopo da implementação (depois do OK)

1. Reaproveitar a tela atual de WhatsApp e o Messenger interno como
   componentes das duas abas; sem reescrever envio/leitura.
2. Rota única de mensagens no portal do agente; menu lateral passa a
   apontar para ela (links antigos redirecionam).
3. Sem mudança de banco: `portalMessages`, vínculo de assistente e
   sessão de WhatsApp do agente continuam os mesmos.
4. Testes: troca de aba não mistura listas nem rascunhos; não lidas por
   aba; envio para assistente continua dual (portal + WhatsApp dela);
   envio na aba WhatsApp continua só para o contato escolhido.

## Riscos e cuidados

- **Envio para a pessoa errada** é o risco principal: mitigado por abas
  com cor/selo distintos, fechar conversa ao trocar de aba e nome do
  destinatário sempre visível no topo da conversa.
- **Regressão na tela de WhatsApp atual**: mitigado reaproveitando os
  componentes existentes e publicando com rollback (versão anterior).
- **Permissões**: cada agente só vê a própria equipe vinculada e o
  próprio WhatsApp; nada de lista compartilhada entre agentes.
- O WhatsApp exclusivo de agentes continua fora desta tela: ele é só
  para falar com agentes e não vira aba nem rota de assistente.

## O que muda no dia a dia do agente

- Um lugar só para falar com equipe, assistente e clientes.
- Assistente responde do WhatsApp dela e a conversa fica registrada no
  portal, sem o agente precisar trocar de tela.
- Cliente continua na lista geral, separado da equipe, sem risco de
  misturar conversa interna com conversa de cliente.

## Decisões para Rafael aprovar

1. Nomes das abas: "Equipe" e "WhatsApp" (proposto) ou outros?
2. Aba que abre primeiro ao entrar: "WhatsApp" (proposto, é o uso
   principal) ou "Equipe"?
3. Manter a tela antiga de WhatsApp acessível por um tempo ou trocar
   de uma vez com redirecionamento?

## Requisitos adicionais de Rafael (2026-12-19 02:14 ET)

Valem para a tela unificada inteira (aba Equipe e aba WhatsApp):

1. **Som ao chegar mensagem nova** — o portal emite um som sempre que
   chegar mensagem nova, em qualquer aba.
2. **Badge com contagem no balão do chat** — o balão/launcher mostra o
   número de mensagens não lidas.
3. **Filtro de mensagens não lidas** nas listas.
4. **Mensagens arquivadas separadas das ativas** — Rafael ditou
   "mensagens adequadas", interpretado aqui como **arquivadas**;
   confirmar com ele. Conversa arquivada sai da lista ativa, fica numa
   visão "Arquivadas" e volta para as ativas se chegar mensagem nova
   (ou por ação manual de desarquivar).

### Estado atual (verificado no código em 2026-12-19)

- **Messenger interno (aba Equipe de hoje): já tem** som de mensagem nova
  (beep via WebAudio ao detectar não lidas), badge com contagem no balão
  (some quando zera, teto "99+") e filtro "Todas / Não lidas".
  Não tem arquivadas.
- **Tela de WhatsApp atual: não tem** filtro de não lidas nem arquivadas
  no código da tela; som/badge dela não foram confirmados — na tela
  unificada, os quatro itens passam a valer também para a aba WhatsApp,
  reaproveitando o mecanismo que já funciona no Messenger.
- Arquivadas é item novo nas duas abas: precisa de marcação por conversa
  (por agente), sem apagar mensagem nenhuma.
5. **Modo mudo por agente** (Rafael, 2026-12-19 02:14 ET) — opção fácil de
   ligar/desligar na própria tela de mensagens para o portal não emitir
   sons; preferência de cada agente, persistida entre sessões. No mudo, o
   badge de não lidas continua aparecendo normalmente — só o som desliga.
