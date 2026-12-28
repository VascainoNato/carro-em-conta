# Garagem e stock

Cada conta particular tem a sua garagem. Uma loja tem uma só, vista por toda a equipa. Uma conta particular que passa a profissional deixa de ver a dela; volta a vê-la se voltar a particular. A da loja acaba com a loja.

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /api/garagem?dias=&ordem=&pagina=&porPagina=` | | `Viatura[]`, com `meta: { total, pagina, paginas, resumo }`. `dias` é 30, 60 ou 90; `ordem` é `recentes`, `parados` ou `valor` |
| `POST /api/garagem` | `PedidoViatura` | O carro, com `valores`. Numa loja, `loja.entradaEm` é obrigatório |
| `POST /api/garagem/consultas` | `{ consulta }` | O carro. Precisa de modelo e ano exatos. Se já lá estiver, responde com o que existe |
| `GET`, `PUT`, `DELETE /api/garagem/:id` | `PedidoViatura` no `PUT` | O carro com `valores: { dia, mercado, anuncios }[]`, ou `null` ao remover |
| `GET /api/garagem/stock` | | Os últimos envios da loja |
| `POST /api/garagem/stock?nome=` | O ficheiro, em `application/octet-stream` | Todos os envios, com o novo em primeiro |

- **Quem muda:** o particular, a sua. Numa loja, quem tem `stock:gerir`; o vendedor só vê.
- **Ano:** o certo em `ano` ou, com `ano` a `null`, um intervalo em `anoMin` e `anoMax`. Basta um dos lados. O ficheiro do stock traz sempre o ano certo, que substitui o intervalo.
- **Limites:** 10 carros por conta e 500 por loja. Depois disso, `LIMITE_ATINGIDO` (409).
- **Valor:** calculado por `avaliar()`, com as regras de uma consulta. Mede-se ao guardar e de 7 em 7 dias. Sem carros suficientes, `mercado` é `null`.
- **Email:** juntar um carro, à mão ou de uma consulta, envia um email a quem o juntou (`emailNaGaragem`). Não leva o que o stand pagou nem o lucro. O ficheiro do stock não envia um por carro.
- **Contas da loja:** são feitas aqui (`contasDe` em `services/garagem.service.ts`). O custo de estar parado é o custo diário que o stand indicou vezes os dias. Sem preço de compra, não há contas ao lucro. `despesas` e `custoDia` a `null` querem dizer que o stand não sabe: as contas fazem-se sem eles, e o site diz que não contam.
- **Avisos:** `npm run fila` trata deles às 09:00 de Lisboa. O do preço segue a frequência de cada carro; o dos 30, 60 e 90 dias é só para lojas. Vários carros no mesmo dia dão um aviso só.

## Ficheiro do stock

XLSX, CSV ou ZIP até 4 MB e 5 por dia. O tipo confirma-se pelo conteúdo, e o ZIP não é aberto. Segue por email para `STOCK_PARA` ou, sem ela, para `RECUPERACAO_PARA`. Não fica no servidor e **não passa por antivírus**.

```bash
npm run stock                                  # os que estão por tratar
npm run stock -- tratar <id>                   # a loja vê "Em tratamento"
npm run stock -- carregar <id> ficheiro.csv    # põe os carros na garagem da loja
npm run stock -- concluir <id>                 # a loja vê "Concluído" e recebe um email
```

Colunas do CSV: `referencia;marca;modelo;ano;km;combustivel;caixa;entrada;preco_compra;despesas;preco_anunciado;nome`. A `referencia` é a do stand: carregar outra vez a mesma atualiza o carro em vez de o repetir. Se uma linha tiver um erro, nada é gravado.
