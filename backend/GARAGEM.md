# Garagem e stock

Cada conta particular tem a sua garagem. Uma loja tem uma só, vista por toda a equipa. Uma conta particular que passa a profissional deixa de ver a dela; volta a vê-la se voltar a particular. A da loja acaba com a loja.

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /api/garagem?dias=&ordem=&pagina=&porPagina=` | | `Viatura[]`, com `meta: { total, pagina, paginas, resumo }`. `dias` é 30, 60 ou 90; `ordem` é `recentes`, `parados` ou `valor` |
| `POST /api/garagem` | `PedidoViatura` | O carro, com `valores`. Numa loja, `loja.entradaEm` é obrigatório |
| `POST /api/garagem/consultas` | `{ consulta }` | O carro. Precisa de modelo e ano exatos. Se já lá estiver, responde com o que existe |
| `GET`, `PUT`, `DELETE /api/garagem/:id` | `PedidoViatura` no `PUT` | O carro com `valores: { dia, mercado, anuncios }[]`, ou `null` ao remover |
| `PUT /api/garagem/:id/tendencia` | `{ ligada }` | O carro. Só num particular |
| `PUT /api/garagem/:id/lembretes` | `{ iuc, inspecao: { matricula, data }, seguro }`, cada um a `null` se não se quer | O carro, com `lembretes.proximos` |
| `GET /api/garagem/:id/relatorio` | | `{ viatura, avaliacao, oferta }`, para o PDF. Só num particular |
| `GET /api/garagem/stock` | | Os últimos envios da loja |
| `POST /api/garagem/stock?nome=` | O ficheiro, em `application/octet-stream` | Todos os envios, com o novo em primeiro |

- **Quem muda:** o particular, a sua. Numa loja, quem tem `stock:gerir`; o vendedor só vê.
- **Ano:** o certo em `ano` ou, com `ano` a `null`, um intervalo em `anoMin` e `anoMax`. Basta um dos lados. O ficheiro do stock traz sempre o ano certo, que substitui o intervalo.
- **Limites:** 10 carros por conta e 500 por loja. Depois disso, `LIMITE_ATINGIDO` (409).
- **Valor:** calculado por `avaliar()`, com as regras de uma consulta. Mede-se ao guardar e de 7 em 7 dias. Sem carros suficientes, `mercado` é `null`.
- **Email:** juntar um carro, à mão ou de uma consulta, envia um email a quem o juntou (`emailNaGaragem`). Não leva o que o stand pagou nem o lucro. O ficheiro do stock não envia um por carro.
- **Contas da loja:** são feitas aqui (`contasDe` em `services/garagem.service.ts`). O custo de estar parado é o custo diário que o stand indicou vezes os dias. Sem preço de compra, não há contas ao lucro. `despesas` e `custoDia` a `null` querem dizer que o stand não sabe: as contas fazem-se sem eles, e o site diz que não contam.
- **Avisos:** `npm run fila` trata deles às 09:00 de Lisboa. O do preço segue a frequência de cada carro; o dos 30, 60 e 90 dias é só para lojas. Vários carros no mesmo dia dão um aviso só.
- **Subidas e descidas:** com `tendencia` ligada, avisa quando o preço de mercado do carro muda 5% ou mais, ou os anúncios do mesmo modelo e ano mudam 20% ou mais, em 30 dias (`TENDENCIA`, em `src/config/garagem.ts`). Os anúncios só contam a partir de 15, e os sites que se começaram a recolher a meio ficam de fora. Vê-se todos os dias às 09:00. Depois de avisar, compara-se com esse dia, e por isso a mesma mudança não se repete. Mudar o carro ou os quilómetros também recomeça a comparação. O aviso (`garagem-tendencia`, no site e por email) traz só os números.
- **Lembretes:** opcionais, por carro, para particulares e lojas. Avisam 30 e 7 dias antes (no seguro também 45), no site e por email (`garagem-lembrete`), um só por dia com todos os prazos. As regras e as fontes estão em `src/config/lembretes.ts`, e `LIGADOS` desliga uma regra inteira.
  - **IUC:** a pessoa diz quanto paga por ano, com todos os carros. Em 2027 paga-se em outubro ou, acima de 500 €, em julho e outubro. A partir de 2028, em abril; acima de 100 €, também em outubro; acima de 500 €, também em julho. O prazo é o fim do mês. No ano da matrícula não se avisa.
  - **Inspeção:** aos 4, 6 e 8 anos da matrícula e depois todos os anos, para ligeiros de passageiros. Nos outros veículos, a pessoa indica a data da próxima. Sem a data da matrícula, depois dessa não há mais nenhuma até indicar outra.
  - **Seguro:** a data da renovação, que se repete todos os anos.
  - Guarda-se a data da matrícula, nunca o número. Tirar todos os lembretes apaga as datas.
- **Relatório em PDF:** o site pede-o a `/pdf` com `{ viatura }`. Tem a evolução, os semelhantes, os preços por ano e por quilómetros e quantos há à venda na zona. Não leva o nome que a pessoa deu ao carro, que pode ser a matrícula, e não fica guardado.

## Ficheiro do stock

XLSX, CSV ou ZIP até 4 MB e 5 por dia. O tipo confirma-se pelo conteúdo, e o ZIP não é aberto. Segue por email para `STOCK_PARA` ou, sem ela, para `RECUPERACAO_PARA`. Não fica no servidor e **não passa por antivírus**.

```bash
npm run stock                                  # os que estão por tratar
npm run stock -- tratar <id>                   # a loja vê "Em tratamento"
npm run stock -- carregar <id> ficheiro.csv    # põe os carros na garagem da loja
npm run stock -- concluir <id>                 # a loja vê "Concluído" e recebe um email
```

Colunas do CSV: `referencia;marca;modelo;ano;km;combustivel;caixa;entrada;preco_compra;despesas;preco_anunciado;nome`. A `referencia` é a do stand: carregar outra vez a mesma atualiza o carro em vez de o repetir. Se uma linha tiver um erro, nada é gravado.
