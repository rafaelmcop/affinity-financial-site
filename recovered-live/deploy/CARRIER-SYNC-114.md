# Sincronização das seguradoras — conector 1.1.4

## Problema e correção

O conector 1.1.3 abre uma aba técnica no endereço antigo do Five Rings. O portal redirecionava essa aba para a tela completa de Integrações. Além de duplicar a interface, isso fazia a verificação de tarefa ativa da extensão perder a referência do endereço esperado.

O portal passa a atender esse endereço antigo, quando `background=1`, com um executor mínimo autenticado e restrito à função Five Rings. Não há redirecionamento para Integrações. A entrada manual normal continua levando a Integrações.

Na versão 1.1.4 da loja, a extensão possui a tarefa e usa uma aba Affinity já aberta para as gravações autenticadas. A tarefa continua ao navegar entre as telas. Não cria nem fecha outra aba Affinity. Abas técnicas da seguradora ainda podem ser necessárias para ler a sessão autenticada. Mantenha ao menos uma aba do portal aberta.

A conta é conferida antes de cada requisição. As gravações Five Rings e National Life incluem um identificador de dono que o servidor compara com a sessão autenticada. Troca de conta interrompe a tarefa; não envia os registros à conta que acabou de entrar. Origem, perfil normal/anônimo e acesso a cada função continuam isolados.

## Interface

- “Sincronizar Five Rings” atualiza clientes, apólices, equipe e créditos do Five Rings.
- “Sincronizar National Life” executa a leitura da National Life.
- As seções expansíveis identificam a seguradora. O primeiro botão não dispara as duas integrações.
- Quando National Life não está liberada, a seção explica a necessidade de liberação pelo Admin e do número de agente NLG. A API permanece restrita.

## Um aceite de dados

A National Life deixa de ser um host opcional com autorização separada. O pacote declara os quatro hosts específicos necessários à instalação, sem ampliar para outros sites. O aceite versão 2 da extensão descreve as duas seguradoras. Uma única escolha habilita ou desabilita novos trabalhos para ambas.

O Chrome continua controlando as permissões de acesso aos sites e pode pedir confirmação na atualização. O código não concede essas permissões sozinho. A escolha antiga não é convertida silenciosamente em autorização de escopo ampliado: quem atualiza para essa versão revisa o aceite único uma vez. Não são capturados cookies, senhas ou códigos. Login e verificações das seguradoras permanecem nos serviços originais.

## Validação

Testes sintéticos cobrem navegação durante leitura, deduplicação de tarefas, ausência de nova aba Affinity, troca de conta, modo anônimo, destino permitido, runner antigo com autenticação/função, aceite sem permissão de navegador, revogação e botões separados. Nenhuma mensagem real ou registro fictício foi enviado a cliente ou banco de produção para testar.

O pacote é gerado por `integrations/five-rings-store/build.mjs`; a versão pública verificada em 8 de dezembro de 2026 era 1.1.3. Preparar ou enviar 1.1.4 para análise não significa que a loja já aprovou a atualização.
