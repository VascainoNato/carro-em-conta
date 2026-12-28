# O quadro da loja

O percurso de uma consulta dentro da loja, da pesquisa ao negócio. O vendedor só vê e muda as suas consultas; o gerente e o lojista veem as de todos. As comparações não têm percurso.

O que cada pessoa pode fazer decide-se só em `src/config/processos.ts`. O site mostra o que a API lhe diz em `acoes` e `destinos`, e nunca decide sozinho.

## Estados e ações

| Ação | De | Para | Quem |
|---|---|---|---|
| `pedir` | consulta, coluna da loja, alterações, recusada | avaliação | Quem fez a consulta |
| `aprovar` | avaliação, alterações | aprovada | Gerente ou lojista |
| `devolver` | avaliação, aprovada | alterações | Gerente ou lojista |
| `aceitar` | alterações | aprovada | Quem fez a consulta, se todos os pontos pedidos tiverem valor |
| `recusar` | avaliação, alterações, aprovada, proposta | recusada | Gerente ou lojista |
| `propor` | consulta, coluna da loja, aprovada, feito, perdido | proposta | Quem fez a consulta |
| `fechar` | coluna da loja, aprovada, proposta | feito | Quem fez a consulta |
| `perder` | tudo o que não terminou | perdido | Quem fez a consulta |
| `mover` | consulta, coluna da loja, aprovada, proposta | uma coluna da loja, ou de volta | Quem fez a consulta, gerente ou lojista |

- **A avaliação é opcional.** De uma consulta pode passar-se logo a proposta; o cartão diz "Sem avaliação do gerente".
- **O resultado original não muda.** As contas corrigidas ficam em `processo`, e o histórico guarda o antes e o depois.
- **`versao`** vai em cada ação. Se outra pessoa mudou a consulta entretanto, a resposta é `409 PROCESSO_MUDOU` e nada se perde.
- **Limite de compra:** por pessoa. Avisa em `acimaDoLimite`, mas não impede.

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /api/processos?coluna=&pessoa=&dias=&quantos=` | | `Cartao[]`, com `meta: { total }`. `coluna` é uma chave de origem ou o id de uma coluna da loja |
| `GET /api/processos/:id` | | A consulta, o estado e o histórico |
| `POST /api/processos/:id/contas` | As contas corrigidas | Como ficaria. Não grava nada |
| `POST /api/processos/:id/preco` | `{ preco: { de, ate }, contas? }` | O lucro, a diferença para o mercado e a resposta de cada extremo. Não grava nada |
| `POST /api/processos/:id/acoes` | `{ acao, versao, ... }` | O mesmo que o `GET` |

## O preço a apresentar ao cliente

Um preço é `{ de, ate }`. Com `de` a null, é um preço certo.

1. **`pedir`** leva `posicao`: o preço que quem fez a consulta quer apresentar, ou null se ainda não sabe.
2. **`devolver`** leva `pedido`, com pelo menos um ponto: `preco`, `lucro`, `reparacao`, `iva`, `carro` ou `outro`. Os dois últimos são texto. A `mensagem` é opcional. Contas impossíveis são recusadas logo aqui.
3. **`aceitar`** só leva a `versao`. A API aprova com os valores que o gerente gravou e ignora os que vierem do site. Com um ponto em texto, a ação não existe: responde-se com `pedir`. Quem pediu as alterações recebe o aviso `alteracoes-aceites`, só no site.
4. **`aprovar`** leva `valor` e `minimo`, ambos opcionais. Sem `valor`, fica o que as contas dão.

| | `valor` | `minimo` | O que para a proposta |
|---|---|---|---|
| Comprar | Máximo a pagar | Preço por onde começar | Acima de `valor` |
| Vender | Preço a anunciar | Mínimo a aceitar | Abaixo de `minimo` |

Do outro lado, o site avisa e a proposta segue. Os pedidos antigos só têm mensagem: mostram-se na mesma e respondem-se com `pedir`.

## Colunas da loja

Só o lojista as muda (`quadro:editar`). Uma loja que nunca mexeu nelas não tem linhas em `quadro_coluna` e usa as seis de origem.

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /api/loja/quadro` | | `{ versao, colunas }`, com as de origem que deixou de usar (`ativa: false`) |
| `PUT /api/loja/quadro` | `{ versao, colunas: [{ id, nome }], destinos: { [idQueSai]: idDeDestino } }` | O mesmo que o `GET` |

- `consultas` é sempre a primeira e `concluidas` a última. As três da avaliação saem e voltam juntas. Até 12 colunas, com nomes de 1 a 30 caracteres, sem repetir.
- As que faltam no pedido saem. Se tiverem consultas, `destinos` diz para onde vão: `consultas`, `proposta` ou uma coluna da loja. Nunca para `aprovadas`, porque ninguém as aprovou. A mudança fica no histórico de cada uma.
- Grava-se tudo numa transação. Se as colunas mudaram entretanto, a resposta é `409 QUADRO_MUDOU`.
- Mover não aprova nada, e uma aprovação já dada mantém-se.
- `passo` é o nome que a loja deu à coluna. Só vem quando não é o de origem, também nas listas e no desempenho.
- A equipa ligada recebe `{ tipo: "quadro" }` e pede tudo outra vez.

## Proposta ao cliente

Sai de uma consulta aprovada. Também pode sair sem aprovação se quem a fez for gerente ou lojista, ou se a loja não usar a avaliação (`config/propostas.ts`). `GET /api/processos/:id` diz se pode (`proposta.pode`) e os limites aprovados (`proposta.maximo`, `proposta.minimo` e `proposta.aprovado`).

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /api/processos/:id/propostas` | | `Proposta[]`, da mais recente para a mais antiga |
| `POST /api/processos/:id/propostas` | `{ cliente, preco, dias, email?, mensagem? }` | O mesmo que o `GET`. A consulta passa para a coluna das propostas |
| `DELETE /api/processos/:id/propostas/:proposta` | | O mesmo que o `GET`. O link deixa de abrir |
| `POST /api/propostas/ler` | `{ codigo }` | Sem sessão: só o que o cliente pode ver |

- **O cliente nunca recebe** o preço máximo ou mínimo, o lucro, as despesas nem o número da consulta. Vê o nome e o email de quem fez a consulta.
- O link é `SITE_URL/proposta/<codigo>`. Abre até 90 dias depois do fim da validade, a dizer que já terminou. Para se a proposta for desativada, a consulta cancelada ou a pessoa sair da loja.
- Com email, segue pela fila `email`, com o PDF. Precisa de `npm run fila`. O email do cliente é apagado 90 dias depois do fim da validade.
- O PDF tem um só modelo, em `frontend/src/servidor/pdf/proposta.tsx`. Não se guarda em ficheiro.

## Desempenho

`GET /api/loja/desempenho?pessoa=&dias=` (`consultas:loja`). O lucro das vendas usa o preço final, o que se pagou e as despesas; o das compras é uma previsão, com a venda ao preço de mercado do dia da consulta menos 5%. Os negócios sem dados suficientes ficam de fora, e `foraDasContas` diz quantos são.
