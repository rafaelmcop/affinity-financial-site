# National Life em segundo plano — conector 1.1.6

O pacote deixa de criar a página carrier-sync-runner.html em qualquer caminho de início. Usa uma aba Affinity existente para gravar dados, com a mesma verificação de conta e de perfil normal/anônimo.

As páginas de leitura National Life são criadas em uma janela técnica do Chrome minimizada, sem foco. O Chrome precisa manter páginas carregadas para ler a interface autenticada; não existe uma aba comum totalmente invisível. Não tentamos incorporar a seguradora em iframe nem contornar as restrições dela.

Se o agente inicia a sincronização e a sessão exige login, um pop-up da própria National Life aparece. O conector espera a página de agente autenticada, fecha o pop-up que criou e recarrega a página técnica para continuar. O titular ainda passa pela verificação de nome/número antes da importação. Login, MFA e CAPTCHA são realizados pelo usuário no serviço original; nenhuma senha, cookie ou código é extraído.

A sincronização automática não abre login com foco: registra a necessidade de iniciar uma sincronização manual. Encerramento, erro e timeout limpam somente IDs de abas criadas pela extensão. Abas do agente e abas que ele acrescentar à janela técnica são preservadas. As permissões de sites e APIs não foram ampliadas.

A correção depende de atualizar o conector instalado. O antigo 1.1.3 pode continuar abrindo o executor enquanto estiver instalado. O status de revisão/publicação da loja deve ser conferido, sem tratar pacote preparado como aprovado.
