# Chat da loja

Para lojistas, gerentes e vendedores (`chat:usar`), e só dentro da própria loja. Os particulares só entram nas conversas com os stands que lhes enviaram propostas (`chat:conversar`; ver a fase 5 em `PARTICULARES.md`).

## Como funciona

Tudo o que se grava vai por um pedido HTTP normal. A mensagem fica primeiro no banco e só depois o WebSocket avisa quem está ligado. Se a ligação cair, o site liga-se outra vez e volta a pedir as conversas e as mensagens.

Tipos de conversa: `geral` ("Toda a loja", criada sozinha), `grupo` (só o lojista e os gerentes criam e mudam) `direta` (duas pessoas) e `cliente` (um particular e um stand, sobre um pedido).

- O lojista e os gerentes **não** leem as conversas a dois em que não está.
- Quem entra num grupo vê só as mensagens a partir desse momento.
- As mensagens ficam enquanto a loja existir. O autor pode apagar uma sua para todos, com o ficheiro.

## Pedidos

Todos começam por `/api/chat`.

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /pessoas` | | `{ id, nome, funcao, suspensa, ligada }[]`, sem emails |
| `GET /conversas?quantas=&aberta=` | | `Conversa[]`, com a última mensagem e `porLer`. As mais recentes, 30 por omissão. A de `aberta` vem sempre, mesmo que seja antiga |
| `POST /conversas/direta` | `{ pessoa }` | `{ id }`. Se já existir, devolve a mesma |
| `POST /conversas/grupo` | `{ nome, pessoas }` | `{ id }` |
| `PUT /conversas/:id/grupo` | `{ nome, pessoas }` | `{ id }` |
| `GET /conversas/:id/mensagens?antes=` | | `Mensagem[]`, 40 de cada vez, da mais nova para a mais antiga, com `meta: { haMais }` |
| `POST /conversas/:id/mensagens` | `{ chave, texto, anexo? }` | `Mensagem` |
| `POST /conversas/:id/consultas` | `{ chave, consulta, texto, comContas? }` | `Mensagem`, com o resumo da consulta e o PDF |
| `PUT /conversas/:id/lida` | `{ ate }` | `null` |
| `DELETE /mensagens/:id` | | `null` |
| `POST /anexos?tipo=&nome=` | o ficheiro, como `application/octet-stream` | `{ id, tipo, nome, mime, bytes }` |
| `GET /anexos/:id` | | o ficheiro |

`chave` é um UUID escolhido pelo navegador. Enviar outra vez com a mesma chave não repete a mensagem. Os tipos estão em `src/types/chat.types.ts`.

Ao partilhar uma consulta só segue o `id`: a API confirma que é de quem envia e lê o resultado guardado. Se a consulta for cancelada, `consulta.resumo` fica a `null` e o PDF não se descarrega, até ser reativada. Se a conta de quem a fez for apagada, `consulta.id` fica a `null`, mas o resumo e o PDF continuam na conversa.

**Quem a pode abrir:** quem a fez, quem está numa conversa onde foi partilhada e o responsável da loja. Os outros recebem 404. Apagar a mensagem, ou remover o acesso em "Quem pode ver", tira outra vez o acesso.

**Sem as contas.** Com `comContas: false`, o resumo, o PDF e `GET /api/conta/consultas/:id` levam só o preço do mercado: sem o valor pedido, as despesas, o lucro nem o veredicto. Sem este campo, seguem com as contas. Quem a recebeu das duas formas vê as contas. Uma consulta antiga, sem o resultado guardado, só pode seguir com as contas.

## Ligação

`/api/chat/ligacao`, com o cookie da sessão. O servidor envia `mensagem`, `apagada`, `lida`, `escrever`, `presenca`, `conversas` (a lista mudou: pedir outra vez) e `consulta` (foi cancelada ou reativada: pedir outra vez as mensagens dessa conversa) e `notificacao` (há um aviso novo no sino: ver [CONTA.md](CONTA.md#notificações); se for de mensagens, traz a `conversa`), `processo` (uma consulta mudou no quadro) e `quadro` (mudaram as colunas: ver [PROCESSOS.md](PROCESSOS.md)). O navegador só envia `{ tipo: "escrever", conversa }`.

- A origem tem de ser a de `SITE_URL`, porque o CORS não protege WebSockets.
- A cada 25 segundos há um sinal e a sessão é confirmada outra vez. O Next corta aos 30 uma ligação parada.
- `4001` quer dizer que a pessoa perdeu o acesso: não vale a pena religar.
- Até 8 ligações por conta, recados de 1 KB e 60 por minuto.

## Ficheiros

| Tipo | Formatos | Máximo |
|---|---|---|
| `imagem` | JPG, PNG, WebP | 10 MB |
| `audio` | MP4, WebM, OGG | 10 MB. O site grava até 5 minutos |
| `video` | MP4, WebM, MOV | 50 MB |
| `documento` | PDF, DOCX, XLSX, sem macros | 20 MB |

- Ficam em `PASTA_CHAT`, fora da pasta pública, com uma pasta por loja. Entram nas cópias de segurança à parte do banco.
- A API confere o conteúdo, não só o nome. Os documentos são sempre descarregados.
- Cada loja tem 2 GB. Um ficheiro que nunca seguiu numa mensagem é apagado ao fim de 24 horas.
- O site desenha as fotografias de novo antes de as enviar, o que retira a localização. Os vídeos e os documentos seguem como estão.
- O Next corta por omissão os corpos acima de 10 MB. O limite está em `frontend/next.config.ts` (`proxyClientMaxBodySize`) e tem de ser maior do que o maior ficheiro.

## Limites conhecidos

- **Não há antivírus.** Juntar um antes de abrir o site ao público.
- **Só funciona com um servidor da API.** Com vários, cada um só avisa quem está ligado a ele.
- Um proxy à frente do site tem de deixar passar WebSockets e corpos de 51 MB.
- Não há chamadas, reações, edição de mensagens nem avisos com o site fechado.
