# Revisão de segurança — 8 de dezembro de 2026

Esta revisão parte de `agent/personalizar-mensagens-agentes` e fica isolada em `chatgpt/seguranca`. Não altera credenciais reais, bancos de produção ou permissões de usuários. Não publica a mudança de autenticação automaticamente.

## As 12 consultas SQL

As linhas abaixo são as da branch base; novas importações podem deslocá-las. Não foi encontrada entrada do usuário interpolada como SQL nesses 12 pontos. Não se deve substituir identificadores SQL por `?`: parâmetros representam valores, não nomes de colunas. As listas de colunas já são listas de valores permitidos, definidas no código.

| Linha na base | Trecho | Origem e proteção |
| --- | --- | --- |
| 155 | `PROFESSIONAL_MAILBOX_SQL` em `mailboxUnreadStatement` | Predicado literal declarado no worker, sem substituições. A conta vem da sessão e é vinculada com `bind`. |
| 42547 | `definition` | Elemento da lista literal `profileColumns` de `ensureCalendlyTables`, com 13 definições de coluna. Não lê o pedido HTTP. |
| 43656 | `column` | Lista literal de três colunas da migração de `careerApplications`. |
| 43682 | `column` | Lista literal de quatro colunas da migração de `reviewInvites`. |
| 43810 | `column` | Lista literal de quatro colunas da migração de `agentApplications`. |
| 43830 | `column` | Mesma lista fixa de `reviewInvites`, no fluxo de aplicações. |
| 44011 | `guard.sql` | `applicationVersionGuard(previous)`, em `application-client-data.js`. Só usa nomes da lista fixa `revisionColumns`; os dados da versão anterior ficam em `guard.values`, passados a `bind`. Chaves extras do objeto não viram colunas. |
| 44044 | `column` | Mesma lista fixa de `reviewInvites`, no envio da aplicação. |
| 44597 | `where` da caixa de e-mail | Montado apenas com fragmentos literais. Pasta escolhida em lista permitida; pasta personalizada, assunto, remetente e pesquisa usam `?` e `bind`. O filtro de dono permanece obrigatório e os joins também são limitados à conta. |
| 44600 | `PROFESSIONAL_MAILBOX_SQL` na contagem | Predicado literal; conta vinculada por parâmetro. |
| 44601 | `PROFESSIONAL_MAILBOX_SQL` nos temas | Predicado literal; conta vinculada por parâmetro. |
| 46129 | `where` dos agentes | Um operador condicional escolhe entre dois fragmentos literais conforme o procedimento autorizado. Não utiliza campos do pedido. |

O teste `dynamic-sql-review.test.mjs` verifica os 12 pontos, as listas e a execução do bloco real da caixa de e-mail com pesquisas maliciosas, apóstrofos e pasta forjada. `sql-injection.test.mjs` cobre a lista de colunas da versão da aplicação e o isolamento entre contas.

## Senha administrativa

Antes, `admin.login` comparava a senha com `ADMIN_PASSWORD` por digest e `admin.changeMyPassword` a comparava diretamente. Ambos aceitavam texto puro. A troca de senha também podia recorrer à variável mesmo quando já existia conta no banco.

Agora, a autenticação inicial aceita somente `ADMIN_PASSWORD_HASH` no formato bcrypt, com custo entre 10 e 16. Falta de hash, formato inválido ou falha na comparação recusam o acesso. Contas existentes continuam usando exclusivamente seu `passwordHash` do banco; a variável não contorna bloqueio, senha alterada ou situação da conta.

### Antes de implantar

- Se o administrador já possui conta ativa no banco, a autenticação continua pelo hash dessa conta.
- Se depende exclusivamente da variável de ambiente, configure `ADMIN_PASSWORD_HASH` como segredo do Worker antes da implantação. Gere o bcrypt em ambiente confiável. Não coloque senha ou hash no Git, no PR, na linha de comando ou no chat.
- Remova a variável antiga `ADMIN_PASSWORD` pelo gerenciador de segredos depois de confirmar o acesso. O código novo não a consulta.
- Esta revisão não fez essas alterações de produção nem testou senhas reais.

## Cabeçalhos e implantação gradual

O worker já aplica `Content-Security-Policy`, `Permissions-Policy`, `X-Frame-Options`, HSTS e `nosniff`. Já existe também CSP em modo de relatório com nonce. Portanto, não faltam esses três cabeçalhos: a mudança amplia a política de observação, preservando a política aplicada.

A política `Content-Security-Policy-Report-Only` passa a declarar explicitamente:

| Regra | O que libera ou registra |
| --- | --- |
| `default-src 'self'` | Recursos do próprio site quando não houver regra específica. |
| `base-uri 'none'` | Registra qualquer tentativa de alterar a base dos links. |
| `object-src 'none'` | Registra uso de plugins e objetos incorporados. |
| `frame-ancestors 'none'` | Registra inclusão da página em iframe. A exceção interna já existente das telas de assistentes permanece para a própria origem. |
| `form-action 'self' https://calendly.com` | Formulários do site e do Calendly. |
| `script-src` | Scripts locais, scripts com nonce por resposta, Google Maps e arquivos do Calendly em `assets.calendly.com`. |
| `script-src-attr 'none'` | Registra manipuladores JavaScript em atributos; não os bloqueia nesta fase. |
| `style-src` | Estilos locais, inline, Google Fonts em `fonts.googleapis.com` e Calendly. |
| `font-src` | Fontes locais, dados incorporados e `fonts.gstatic.com`. |
| `img-src` | Imagens locais, dados, objetos temporários e HTTPS. Mantido amplo para miniaturas, assinaturas e conteúdo de e-mail. |
| `media-src` | Mídia local, objetos temporários e HTTPS; preserva URLs de vídeos e áudios configuráveis. |
| `connect-src` | Própria origem, Google Maps, Calendly e Vimeo, nos hosts enumerados no código. Outros hosts geram avisos nesta fase. Requisições feitas pelo servidor não são controladas por esse cabeçalho do navegador. |
| `frame-src` | Própria origem, Vimeo, YouTube normal/sem cookies, Google Maps/Google e Calendly. Permite incorporar esses serviços, não permite que eles incorporem o portal. |
| `worker-src 'self' blob:` | Workers locais e temporários. |
| `manifest-src 'self'` | Manifesto do próprio site. |
| `upgrade-insecure-requests` | Declara a preferência por HTTPS; o CSP aplicado já contém essa regra. |

`Permissions-Policy` aplicado continua `camera=(self), microphone=(), geolocation=()`. Nenhuma nova restrição é imposta nesta revisão. Antes de mudar essa política, avaliar câmera/leitura de documentos e gravação de áudio do WhatsApp por rota. Pagamento, USB e sensores podem ser desabilitados futuramente depois de verificar usos reais.

`X-Frame-Options: DENY` e `frame-ancestors 'none'` já protegem contra enquadramento externo. As telas internas de assistentes mantêm a exceção `SAMEORIGIN` / `'self'` existente.

Não foi adicionado coletor de relatórios: os avisos do modo Report-Only podem ser conferidos nas ferramentas do navegador. Um coletor futuro deve remover parâmetros, identificadores e dados pessoais antes de armazenar URLs. Não envie relatórios de páginas privadas a terceiros. A promoção das regras mais restritas para o CSP aplicado depende de validar os fluxos e provedores reais; não foi feita aqui.
