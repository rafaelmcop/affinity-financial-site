# Conector 1.1.5 — acesso e titularidade

As integrações Five Rings e National Life ficam disponíveis a todos os agentes ativos e aprovados, inclusive os que possuem uma lista antiga de módulos. Assistentes, afiliados, contas pendentes e bloqueadas não ganham acesso por essa regra. Os demais módulos continuam respeitando as permissões existentes.

A confirmação manual da conta Five Rings foi retirada. A leitura e o servidor exigem o e-mail Five Rings cadastrado no painel capturado, por endereço completo; a antiga flag de confirmação não permite ignorar uma divergência. Preparar uma conexão não importa dados nem substitui seu vínculo existente.

Na National Life, o conector lê o nome completo e Life Writing # na página /agent. O nome completo deve corresponder ao perfil Affinity. Um nome abreviado só aceita nomes intermediários adicionais quando o número NLG previamente cadastrado corresponde exatamente; sem número prévio, a vinculação exige o nome completo. O servidor valida novamente o nome e o número, salva o número no perfil do próprio agente quando estiver pendente e recusa substituir um número já cadastrado que seja diferente. O piloto também passa pela conferência. Se os dados não puderem ser confirmados, a leitura para antes de coletar apólices.

A API continua exigindo sessão autenticada, agente aprovado, origem válida e dono correspondente. O número de um agente nunca vira padrão para os demais. Os testes usam perfis sintéticos e não enviam mensagens reais.

A versão 1.1.4 foi retirada da revisão para incorporar esta alteração. A versão 1.1.5 precisa ter o envio e o status conferidos na loja; pacote local não significa publicação aprovada.
