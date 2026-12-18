# Chrome Web Store — Affinity Integracao

## Atualização 1.1.7 — enviada à loja em 18/12/2026, revisão pendente

Status confirmado no painel: publicação automática após aprovação; versão publicada observada 1.1.6. Código da PR #26, commit 9443a9b, integrado em e8a33cb.

Nome: Affinity Integracao

Descrição curta: Lê dados autorizados dos portais conectados e atualiza o portal Affinity, sem alterar os dados na origem.

Descrição para a loja:

O Affinity Integracao mantém os dados do seu portal Affinity atualizados a partir das contas que você está autorizado a acessar nos portais conectados.

O acesso aos portais de origem é somente leitura: a extensão não cadastra, edita ou exclui informações nesses portais. Os dados lidos são enviados e gravados na sua conta autorizada no portal Affinity, respeitando as permissões de acesso.

A leitura pode incluir clientes, contatos, equipe, produção e informações de apólices disponíveis na conta conectada. Os campos disponíveis dependem do portal e das permissões do usuário.

Faça o login e as verificações de segurança diretamente no portal de origem. O conector não coleta senhas, códigos de verificação ou cookies e não contorna autenticação multifator nem reCAPTCHA. Mantenha o navegador, uma aba Affinity e as sessões de origem abertos durante a sincronização. Gerencie o acesso aos dados pelo ícone da extensão.

Integração independente da Affinity, sem fornecimento ou endosso das empresas responsáveis pelos portais conectados. Os endereços técnicos de acesso continuam declarados nas permissões do navegador e na política de privacidade.

## Histórico técnico anterior (não usar como texto da loja)

# Chrome Web Store — Affinity Carrier Connector

Verificado na loja oficial em 8 de dezembro de 2026: a versão publicada é 1.1.3, atualizada em 1 de dezembro de 2026. A versão 1.1.4 foi enviada para análise em 8 de dezembro e retirada para incorporar a identificação automática. A versão 1.1.5 foi enviada para análise. O pacote 1.1.6 acrescenta leitura National Life em janela técnica minimizada e login em pop-up; seu envio e status precisam ser conferidos.

Histórico de publicação: Updated 2026-11-30. Version 1.1.3 was uploaded to the existing publisher us.rafael@icloud.com and submitted for review. The dashboard confirmed “Revisão pendente”; automatic publication after approval is enabled. The prior published package was 1.1.0. The pending 1.1.2 review was withdrawn to include rendered-credit capture, achieved-goal parsing, native status_id filters and early complete-team capture in 1.1.3. Submission does not mean installed browsers have received 1.1.3 yet.

Store item: mgpnjfokklkcbgpmkcfhiadldijhapic
Publisher: 16a125e2-2d7d-4c68-a28c-cb7b656e1d14
Distribution: unlisted; no charge to install.

## Descrição da atualização 1.1.6

Connect authorized carrier records to your Affinity agent portal. Sign in directly with Five Rings or National Life and complete the carrier security checks there.

• Five Rings: synchronize available client, policy, agent and production records, with progress and completeness checks.
• National Life: review authorized policy identifiers, issue dates, products, carrier status, agent names, premiums, coverage and available payment fields. A single connector data-access choice covers both carriers. Browser site access and Affinity account permissions are still required.
• Due synchronization can start from any authenticated agent screen. The extension owns the background task and uses an existing Affinity tab for authenticated saves, without opening another Integrations screen. Review progress and pending items in Integrations. Keep the browser and authenticated sessions open.
• Manage data access from the extension icon.

An authorized Affinity account and matching carrier access are required. Available fields depend on the carrier account. The extension does not collect passwords, verification codes or cookies, and does not bypass MFA or reCAPTCHA. Data is transferred to the authenticated Affinity account and is governed by portal permissions.

This is an independent Affinity integration. Five Rings and National Life do not provide, sponsor or endorse this extension.
