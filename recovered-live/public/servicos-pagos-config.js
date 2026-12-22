// Servicos pagos da Affinity — lista editavel (pedido Rafael 2026-12-22).
//
// Como ativar um servico (sem mexer no resto do site):
// 1. No Stripe (conta da Affinity), criar o produto/preco e um Payment Link
//    (ou uma fatura) para o servico. Nenhuma chave secreta vai neste arquivo:
//    Payment Link e um link publico de pagamento (buy.stripe.com).
// 2. Adicionar um item abaixo com nome, descricao, rotulo de valor definido
//    pelo Rafael e o link. Exemplo de formato (valores ficticios de formato,
//    NAO sao precos reais):
//
//    {
//      name: 'Nome do servico definido pelo Rafael',
//      description: 'O que esta incluido, em uma ou duas frases.',
//      priceLabel: 'Valor definido pelo Rafael',
//      stripePaymentLink: 'https://buy.stripe.com/XXXXXXXX'
//    }
//
// Enquanto a lista estiver vazia, a pagina mostra "valor sob consulta" e
// nenhum botao de pagamento. Nunca colocar preco inventado aqui.
window.AFFINITY_PAID_SERVICES = [];
