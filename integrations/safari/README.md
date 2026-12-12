# Conector Safari — preparação para iPhone e iPad

O pacote da Chrome Web Store não instala no Safari. Este diretório documenta a preparação separada para distribuição pela Apple. Não existe ainda link público de TestFlight/App Store. Um ZIP não é um aplicativo instalável no iPhone.

## Gerar o pacote para a Apple

Na raiz do repositório, com as dependências do projeto instaladas:

```sh
node integrations/five-rings-store/build.mjs --safari-output=/tmp/affinity-safari.zip
```

O pacote preserva os leitores Five Rings e National Life, a conferência de titularidade e o aceite de acesso aos quatro sites. Não amplia permissões nem coleta credenciais. Usa background não persistente, sem service worker exclusivo do Chrome. No Safari móvel, National Life abre abas próprias sem depender de windows.create, indisponível no iOS. Se necessário, abre uma aba de login e fecha apenas essa aba após confirmar a sessão; depois continua a leitura. Safari de computador mantém o comportamento anterior.

## Antes de disponibilizar

1. Conferir a adesão existente ao Apple Developer Program; não criar assinatura ou aceitar contrato automaticamente.
2. Usar o empacotador oficial Safari Web Extension no App Store Connect, ou converter o pacote com Xcode para aplicativo iOS/iPadOS. Este Mac tem apenas Command Line Tools, sem Xcode completo.
3. Configurar identificador disponível, assinatura, ícones do aplicativo, privacidade e instruções de teste na conta do proprietário.
4. Distribuir primeiro por TestFlight e verificar em iPhone e iPad reais: login/MFA, concessão dos quatro sites, leitura Five Rings completa, créditos, equipe, National Life, conferência de titular, troca de tela, sessão expirada e limpeza de abas.
5. Só informar disponibilidade depois de existir um build instalável e validado. Nunca sugerir que o pacote Chrome resolve o acesso móvel.

O Safari pode suspender páginas e o background quando o aplicativo é colocado em segundo plano ou o aparelho bloqueia. Não prometemos execução contínua nessas situações. Na primeira validação, manter o Safari em primeiro plano até terminar. Os dados salvos continuam no servidor; um novo início ainda precisa ser validado em aparelho. Os testes automatizados de APIs simuladas não substituem essa validação.

Fontes oficiais:
- https://developer.apple.com/documentation/safariservices/assessing-your-safari-web-extension-s-browser-compatibility
- https://developer.apple.com/documentation/safariservices/packaging-and-distributing-safari-web-extensions-with-app-store-connect
