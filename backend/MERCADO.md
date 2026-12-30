# Mercado da zona, avisos e resumo semanal

O ecrã `/painel/mercado`, para quem tem a permissão `mercado:ver` (particular, lojista e gerente). Numa loja, a zona é o distrito do stand, mesmo que o gerente more noutro; num particular, é o da morada. Pode escolher-se outra: qualquer distrito, a Madeira, os Açores, o Continente ou Portugal inteiro.

## Pedidos

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /api/zona?zona=&dias=30\|90` | Filtros opcionais: `marca`, `modelo`, `combustivel`, `caixa` e os limites `anoMin/Max`, `kmMin/Max`, `precoMin/Max` | `{ zona, zonas: [{ grupo, zonas }], dias, atualizado, listas: [{ lista, disponivelEm, linhas }] }` |
| `GET /api/zona/avisos` | | Os avisos desta pessoa, com `novos`: anúncios que apareceram em 7 dias |
| `POST /api/zona/avisos` | `{ zona, marca, modelo?, anoMin?, anoMax?, kmMax?, precoMax?, combustivel?, caixa? }` | A lista toda. Até 20 por pessoa |
| `GET /api/zona/avisos/:id` | | O aviso, até 20 `anuncios` e a `evolucao: { dia, mediana, anuncios }[]` dos últimos 90 dias |
| `DELETE /api/zona/avisos/:id` | | A lista sem ele |

`zona` é `distrito` (o do stand ou o da morada, se não se disser nada), `continente` ou um nome de `ZONAS`, em `src/config/zona.ts`. Os avisos aceitam os mesmos valores.

## As listas

| `lista` | Quem entra | Ordem |
|---|---|---|
| `mais`, `menos` | 3 anúncios ou mais | Anúncios à venda |
| `depressa` | 10 saídas ou mais na janela | Dias à venda até sair |
| `pouca-oferta` | O mesmo, com menos anúncios hoje do que saídas na janela | Dias à venda até sair |
| `parados` | 10 anúncios ou mais | Metade dos anúncios está à venda há estes dias ou mais |
| `subidas`, `descidas` | 15 anúncios ou mais, hoje e no início da janela | Mudança do preço mediano |

- **`disponivelEm`**: o dia em que passa a haver recolhas suficientes, ou `null`. `depressa`, `pouca-oferta` e `parados` precisam de 30 dias; `subidas` e `descidas`, da janela toda. Até lá, a lista vem vazia.
- **Saída não é venda.** E só conta quem apareceu depois da primeira recolha: dos outros não se sabe quando foram publicados.
- Os anúncios sem distrito só entram em Portugal inteiro. O Continente não inclui a Madeira nem os Açores.
- **Com filtros**, as mesmas contas fazem-se na hora (`linhasFiltradas`), só com os anúncios que os cumprem, e ficam na cache até à recolha seguinte. O preço é o último de cada anúncio, também para a mudança de preço.
- Sem filtros, as contas ficam em `mercado_zona`, refeita no fim de cada recolha e em `npm run bd`. As regras estão em `src/config/zona.ts`.

**Criar um aviso** envia um email a quem o criou, com o que escolheu (`emailAvisoCriado`). Segue pela fila `email`; se a fila falhar, o aviso fica criado na mesma.

## A evolução do que se segue

Cada aviso guarda em `mercado_valor` o preço mediano e o número de anúncios de cada dia de recolha, com os critérios que a pessoa escolheu. Ao criar o aviso, vai buscar os dias que já se recolheram, até 90. Acaba com o aviso.

- O preço máximo do aviso não conta: cortava os carros mais caros e mudava a mediana.
- Com menos de 3 anúncios, `mediana` é `null`. Um dia sem anúncios fica com zero.
- Um anúncio ainda ativo conta até hoje. Assim, um site que falhe uma recolha não parece ter perdido os anúncios.

## O que corre sozinho

Precisa de `npm run fila` sempre ligado.

- **Avisos:** todos os dias às 09:00, depois da garagem. Primeiro guarda-se o dia na evolução de cada aviso. Um aviso com anúncios novos dá uma notificação `mercado-aviso`, no máximo uma por dia, só no site. Os anúncios que já existiam quando se criou o aviso não contam.
- **Resumo semanal:** só para quem tem `resumo:receber` (lojista e gerente), uma permissão à parte para nunca seguir para um particular. À segunda-feira às 08:00, no site e por email (`resumo-semanal`). Diz os carros há 30 dias ou mais no stand, os anunciados acima do preço de mercado e os três modelos que saem mais depressa na zona. Sem nada para dizer, não segue. Desliga-se em `PATCH /api/conta/preferencias` com `{ resumo: false }`.
