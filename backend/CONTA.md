# Contas: contrato para o frontend

Criar conta → receber um código de 6 algarismos por email → escrever o código → sessão iniciada. Entra-se da mesma forma, com o email e um código novo. Não há palavra-passe. Quem é convidado para uma loja cria a conta a partir do link do convite.

Em desenvolvimento, os emails aparecem em <http://localhost:8025>. Nada é enviado para fora da máquina.

## Fluxo

1. **Criar conta:** `POST /api/contas`. **Entrar:** `POST /api/sessoes/codigos`. Ambos devolvem `entradaId`.
2. Guardar o `entradaId` em memória e mostrar o campo do código.
3. `POST /api/sessoes` com `entradaId` e `codigo`. A resposta traz a conta e o cookie da sessão.
4. O registo é igual para todos e cria uma conta `particular`. Para ser lojista: `PUT /api/conta/tipo`, já com sessão.

O cookie é `HttpOnly`: o JavaScript não o vê e o navegador envia-o sozinho. Para saber se há sessão, usar `GET /api/conta`; 401 quer dizer que não há.

## Pedidos

As respostas têm o formato habitual: `{ sucesso, dados }` ou `{ sucesso, erro }`.

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /api/concelhos` | | `{ codigo, nome, distrito }[]`, 308, por ordem alfabética |
| `GET /api/codigos-postais?codigo=4050-262` | | `{ codigoPostal, localidade, concelho, ruas }`. `ruas` não traz o número da porta e pode ter várias ou nenhuma. Se falhar (`NAO_ENCONTRADO` ou `SERVICO_INDISPONIVEL`), a pessoa escreve a morada à mão |
| `POST /api/contas/disponibilidade` | `{ email, nif? }` | `{ emailLivre, nifLivre }`. Sem `nif`, `nifLivre` é `true`. Até 30 pedidos por hora e por IP |
| `POST /api/contas` | `{ email, nome, morada, aceitaTermos: true }` | `PedidoCodigo` |
| `POST /api/contas/recuperacoes` | `PedidoRecuperacao` | `null`, exista ou não a conta |
| `POST /api/sessoes/codigos` | `{ email }` | `PedidoCodigo` |
| `POST /api/sessoes` | `{ entradaId, codigo }` | `Conta` |
| `DELETE /api/sessoes/atual` | | `null` |
| `GET /api/conta` | | `Conta` |
| `PATCH /api/conta` | `{ nome?, morada? }`, com a morada sempre completa | `Conta` |
| `PUT /api/conta/tipo` | `{ tipo: "particular", fecharLoja?: true }` ou `{ tipo: "lojista", nomeStand, nif }` | `Conta` |
| `GET /api/conta/consultas?estado=&tipo=&ver=` | | Uma página. `ativas` (por omissão): `Consulta[]`, da mais recente para a mais antiga. `canceladas`: `ConsultaCancelada[]`, sem preços. `tipo` (`comprar`, `vender`, `comparar`, `calculadora`) e `ver` (`boas`, `medias`, `mas`, `sem-avaliacao`) só filtram as ativas. São as luzes do semáforo do site: `preco-normal` conta em `medias` |
| `GET /api/conta/consultas/resumo` | | `ResumoConsultas`: quantas há de cada tipo e resposta, quantas canceladas e os últimos carros. Com filtros avançados, conta só as que os cumprem |
| `GET /api/conta/consultas/pesquisa?q=` | | Até 20 consultas ativas com todas as palavras, por carro, nome, número, km ou preço. `meta.total` diz quantas há. Sem `q`, as 5 últimas |
| `GET /api/conta/consultas/numero/:numero` | | A consulta com este número, com ou sem traços. As mesmas regras de acesso |
| `GET /api/conta/consultas/:id` | | `Consulta & { visto }`: o resultado inteiro, como se viu nesse dia. `NAO_ENCONTRADO` se não existir ou não a puder ver. Abre para o dono, para o lojista e os gerentes da loja e para quem a recebeu no chat |
| `POST /api/conta/consultas` | `PedidoConsulta`, conforme o `tipo` (ver abaixo) | `Consulta`. Envia também o PDF para o email da conta |
| `POST /api/conta/consultas/:id/partilha` | | `Consulta`. Marca que se criou um link; `partilhadaEm` fica com a data da primeira vez |
| `PATCH /api/conta/consultas/:id` | `{ nome }`, até 60 caracteres. Vazio tira o nome | `Consulta` |
| `DELETE /api/conta/consultas/:id` | | `null`. Cancela, não apaga. |
| `POST /api/conta/consultas/:id/reativar` | | `Consulta` |
| `GET /api/conta/consultas/:id/acessos` | | `AcessosConsulta`: responsável, conversas e links |
| `DELETE /api/conta/consultas/:id/acessos/:conversa` | | `null`. Apaga dessa conversa a mensagem e o PDF |
| `DELETE /api/conta?fecharLoja=sim` | | `null`. Apaga a conta e não tem volta: pedir confirmação. `fecharLoja` só é preciso numa loja com equipa |
| `GET /api/conta/partilhas` | | Uma página dos links criados com sessão, que ainda abrem |
| `DELETE /api/conta/partilhas/:id` | | `null`. O link deixa de abrir |

**Filtros avançados.** `/conta/consultas` e `/conta/consultas/resumo` aceitam, todos opcionais e a somar uns aos outros:

- `nome` (o nome dado ou o número) e `veiculo` (marca e modelo). Cada palavra tem de ser o início de uma palavra, sem contar acentos nem maiúsculas.
- `resultado`: o código do veredicto (`compensa`, `caro`…) ou `sem-avaliacao`.
- Intervalos, com `Min` e `Max` incluídos: `data` (dia em Portugal, `2026-12-27`), `ano`, `km`, `preco` (o que a pessoa indicou) e `valor` (o que a lista mostra). `Min` maior do que `Max` é `PEDIDO_INVALIDO`.
- Uma consulta feita com um intervalo aparece se ele se cruzar com o que se procura. Um lado em aberto não tem limite.
- Numa comparação, `ano` serve se um dos carros servir. Os quilómetros e o preço não se guardam para procurar, por isso esses dois filtros deixam-na de fora.

**Páginas.** Todas as listas aceitam `pagina` (a partir de 1) e `porPagina` (10, 20 ou 50; outro valor é `PEDIDO_INVALIDO`) e trazem `meta: { total, pagina, paginas }`. O mesmo vale em `/api/loja/consultas` e `/api/mercado/veiculos`. Uma página depois da última vem vazia, com o `total` certo.

```ts
interface PedidoCodigo { entradaId: string; expiraEmSegundos: number; reenviarEmSegundos: number }
interface MoradaEntrada { rua: string; codigoPostal: string; localidade: string; concelho: string } // rua com número, "4050-262", código do concelho
interface Conta {
  id: string; email: string; nome: string; tipo: "particular" | "lojista" | "gerente" | "vendedor";
  loja: { id: string; nome: string } | null; // a do lojista e da equipa dele
  permissoes: string[]; // o que pode fazer: ver "Loja e permissões"
  morada: { rua: string; codigoPostal: string; localidade: string; concelho: { codigo: string; nome: string; distrito: string } };
  stand: { nome: string; nif: string; verificado: boolean } | null; // só no lojista
  criadaEm: string;
}
```

**Número, nome e cancelar.**

- `numero` (`TA-7K4M-92QX`) é único e nunca muda. É criado no banco e vai na lista, no resultado, no PDF, no link, no email e no registo de erros do envio. Repetir a mesma consulta no mesmo dia mantém o número e o nome.
- `nome` é interno: não vai no PDF nem no link, porque pode ter o nome de um cliente.
- Quem não a pode ver recebe `NAO_ENCONTRADO` (404), o mesmo de quando não existe.
- **Cancelada**, não abre para ninguém. Quem a fez recebe `CONSULTA_CANCELADA` (409) e pode reativá-la. Quem a podia abrir recebe `CONSULTA_INDISPONIVEL` (409) e não a pode reativar. Os outros recebem 404. Os links ficam suspensos, e o chat deixa de mostrar o resumo e o PDF. Reativar devolve tudo, com os links que ainda estejam no prazo.
- `POST /api/partilhas/ativas` (só para o site) devolve em `dados` os links ativos e em `meta.suspensos` os das consultas canceladas. A limpeza não pode apagar os ficheiros dos suspensos.
- Os links criados antes de haver número não sabem de que consulta são: gerem-se em `/api/conta/partilhas`, e cancelar a consulta não os fecha.

**Histórico de consultas.** Uma só lista para tudo, com `tipo` a dizer o que é. Ficam todas; só se apagam de vez com a conta. O servidor calcula o resultado; os preços enviados pelo navegador não contam.

```ts
type PedidoConsulta = // corpo do POST. Sem "tipo", conta como "avaliacao"
  | { tipo: "avaliacao"; entrada: EntradaAvaliacao; contas: Contas | null }              // comprar e vender; contas só no lojista
  | { tipo: "calculadora"; entrada: EntradaAvaliacao; contas: ContasCalculadora | null } // null: só viu o preço do mercado
  | { tipo: "comparacao"; modelos: Filtro[] };                                           // 1 a 3, como em /comparacoes
interface ContasCalculadora { // o corpo de /simulacoes; "mediana" a null usa o preço do mercado
  perfil: Perfil; operacao: Operacao; objetivo: number; reparacao: number; preco: number | null;
  iva: boolean; desconto: number; mediana: number | null;
  objetivoEm?: "percentagem" | "percentagem-venda" | "euros"; // também em Contas
}
interface ResultadoCarro {
  mercado: number | null; // null sem carros suficientes
  valor: number | null;   // só com contas: máximo a pagar ou preço a anunciar
  veredicto: { codigo: string; mensagem: string } | null;
}
type Consulta = { id: string; numero: string; nome: string | null; feitaEm: string; partilhadaEm: string | null } & (
  | { tipo: "avaliacao"; entrada; contas } & ResultadoCarro
  | { tipo: "calculadora"; entrada; contas } & ResultadoCarro
  | { tipo: "comparacao"; modelos: Filtro[]; resultados: { anuncios: number; mediana: number | null }[] }); // resultados[i] é de modelos[i]
```

**Intervalos.** `entrada` pode ter `modelo`, `ano` e `km` a `null`, com `anoMin`, `anoMax`, `kmMin`, `kmMax`, `precoMin` e `precoMax`. Só vêm os que a pessoa indicou, e as consultas antigas não os têm. Em `modelos`, o mesmo, sem os do preço. Quem recebe a consulta sem contas nunca vê `precoMin`, `precoMax` nem `visto.avaliacao.intervalo`.

**Lucro em percentagem.** Só no lojista. Com `objetivoEm: "percentagem"`, `objetivo` vai de 0 a 100 e é uma parte do custo total: o que se paga pelo carro mais as despesas. Com `"percentagem-venda"`, vai de 0 a 80 e é uma parte do preço de venda, já com a negociação. O site começa na do custo ao comprar e na da venda ao vender. Sem `objetivoEm`, o valor é em euros, como nas consultas antigas. A resposta traz `lucro: { valor, doCusto, daVenda }`, com o lucro em euros e em percentagem do custo e do preço de venda.

**O que se viu.** Ao guardar, fica também o resultado inteiro desse dia, em `visto`. Não vem na lista, só em `GET /api/conta/consultas/:id`:

- `avaliacao`: `{ avaliacao, simulacao }`, as respostas de `/avaliacoes` e de `/simulacoes` (`null` sem contas). Desde o relatório mais completo, `avaliacao.detalhe` traz a régua, a linha do preço ao longo dos km (`linha`, com o preço mediano de cada grupo de carros), os pesos do ano e dos km, os grupos e a base da comparação. As consultas antigas não o têm e mostram só o que ficou guardado.
- `calculadora`: o mesmo, mais `mercado: { resumo, meta, evolucao, veiculos }`, com a primeira página de carros.
- `comparacao`: `{ modelos }`, a resposta de `/comparacoes`.
- `null` nas consultas guardadas antes de isto existir.

1 resultado = 1 consulta. Repetir no mesmo dia atualiza a linha (o `id` mantém-se) e passa-a para cima. Noutro dia cria outra, para não se perder o que se viu antes. São a mesma consulta:

- `avaliacao`: o mesmo pedido, com tudo igual.
- `calculadora`: o mesmo carro (marca, modelo, ano, km, combustível, caixa e os intervalos). Mudar valores, ou passar de comprar a vender, atualiza as contas. O site pode enviar quando a pessoa para de escrever, sem encher a lista.
- `comparacao`: os mesmos modelos, por qualquer ordem.

Na `calculadora`, a resposta traz `entrada.preco` a null e `entrada.reparacao` a 0, porque os valores do negócio estão em `contas`, e `entrada.operacao` igual a `contas.operacao`. Na `comparacao` não há `entrada`: o painel tem de olhar para `tipo` antes de a ler, e isso deve ficar feito antes de se começar a enviar este tipo.

**PDF por email.** Cada `POST` envia o PDF do resultado para o email da conta, sem o site pedir nada. O endereço vem sempre da sessão. Abrir uma consulta já feita não envia.

- O pedido fica numa fila no PostgreSQL (`pg-boss`, esquema `pgboss`), gravado na mesma transação que a consulta: ou ficam os dois, ou nenhum. Não precisa de Redis.
- Quem trata da fila é `npm run fila`, que tem de estar sempre ligado num servidor. Se parar, os pedidos esperam e seguem quando voltar. Neste computador, a API também trata dela.
- O PDF é desenhado pelo site: pede-se em `SITE_URL/pdf`, com o `id` da consulta e um bilhete assinado, que só abre essa consulta e dura 5 minutos. A sessão da pessoa nunca vai para a fila. O site tem de estar ligado.
- Na `calculadora` segue um só email, 30 segundos depois da última mudança.
- Se falhar, tenta mais cinco vezes, com esperas que duplicam a partir de 30 segundos (cerca de 15 minutos ao todo). Até 60 por hora e por conta, contados no banco.
- Os códigos de entrada, a recuperação e os convites não passam pela fila, de propósito: a pessoa está à espera, e o código teria de ficar escrito no banco.

`Lagoa` existe duas vezes (Faro e Ilha de São Miguel): mostrar sempre o distrito ao lado do concelho.

> Os resultados exigem sessão, e quem não a tem deixa a consulta à espera. Ver [PARTICULARES.md](PARTICULARES.md).

## Erros

| Código | HTTP | O que fazer |
|---|---|---|
| `PEDIDO_INVALIDO` | 400 | Mostrar `campos`. Na morada vêm como `morada.codigoPostal`; email ou NIF repetido vem em `email` ou `nif` |
| `CODIGO_INVALIDO` | 400 | Código errado. `tentativasRestantes` diz quantas faltam (4 a 1). Deixar corrigir |
| `CODIGO_EXPIRADO` | 400 | Passou do prazo ou já foi usado. Só serve pedir outro |
| `CODIGO_ESGOTADO` | 400 | Gastou as 5 tentativas (a 5.ª errada já responde isto). Só serve pedir outro |
| `SEM_SESSAO` | 401 | Levar para `/entrar` |
| `SEM_PERMISSAO` | 403 | A função da pessoa não permite isto |
| `ACESSO_SUSPENSO` | 403 | O lojista tirou o acesso. Só aparece depois do código certo |
| `LOJA_COM_EQUIPA` | 409 | A loja tem equipa: avisar o que se perde e repetir com `fecharLoja` |
| `SERVICO_INDISPONIVEL` | 503 | Falhou a procura do código postal (deixar escrever à mão) ou o envio do pedido de recuperação (deixar repetir). Mostrar a `mensagem` |
| `DEMASIADOS_PEDIDOS` | 429 | Mostrar a `mensagem`. `tentarEmSegundos` traz o tempo real que falta, para uma contagem |

O código vale 10 minutos. Por email: 1 pedido por minuto, 5 por hora e 10 por dia. Um código novo não anula o anterior, mas cada um só funciona com o seu `entradaId`: ao reenviar, trocar o `entradaId`.

`tentarEmSegundos` e `tentativasRestantes` vêm dentro de `erro`, ao lado de `codigo` e `mensagem`.

**Pausa por email.** 10 códigos errados numa hora, somando todos os desse email, param o login durante 15 minutos: `/sessoes/codigos`, `/contas` e `/sessoes` respondem `DEMASIADOS_PEDIDOS`. O 10.º erro já responde assim. As sessões abertas continuam, e a resposta é igual com ou sem conta. Um código pedido antes da pausa volta a servir depois dela, se ainda estiver no prazo. Os valores estão em `src/config/conta.ts`.

## Email e NIF únicos

Cada email e cada NIF só podem ter uma conta. A verificação em `/contas/disponibilidade` serve para avisar cedo; quem decide são estes pedidos, que respondem `PEDIDO_INVALIDO`:

- `POST /api/contas`: o email já tem conta. Campo `email`; não é enviado nenhum código.
- `POST /api/sessoes`: o email ganhou conta depois de o código ser pedido. Campo `email`; não abre sessão. Levar para `/entrar`.
- `PUT /api/conta/tipo`: o NIF é de outra conta. Campo `nif`. A conta já existe e continua `particular`.

Um NIF fica livre quando a conta volta a `particular` ou é apagada.

**A API diz se um email ou NIF tem conta**, em `/contas/disponibilidade` e em `/contas`. `POST /api/sessoes/codigos` continua a responder o mesmo com ou sem conta. O limite por IP só funciona com `PROXY_INDICA_IP=sim` e um proxy à frente que escreva o `X-Forwarded-For`: tem de estar ligado antes de abrir ao público.

## Recuperar a conta sem o email

```ts
interface PedidoRecuperacao {
  emailConta: string; emailNovo: string; // têm de ser diferentes
  nome: string; tipo: "particular" | "lojista"; nomeStand?: string; nif?: string; // stand e NIF obrigatórios para lojista
  codigoPostal: string;
  motivo: "sem-acesso" | "mudou-emprego" | "email-errado" | "conta-usada" | "outro";
  criada: "menos-1-mes" | "1-a-6-meses" | "mais-6-meses" | "nao-sei";
  mensagem: string; // 20 a 1000 caracteres
}
```

- O pedido segue por email para `RECUPERACAO_PARA` (`.env`), com cada resposta ao lado do valor da conta. Responder a esse email escreve para `emailNovo`: apagar antes o texto citado, que traz dados da conta.
- Se a conta existir, `emailConta` recebe um aviso. **A API nunca muda o email da conta.** Quem decide é uma pessoa, e a mudança é feita à mão no banco.
- Limites: 1 por minuto e 3 por dia para cada `emailConta`; 5 por hora e por IP, só com `PROXY_INDICA_IP=sim`. Um pedido que não seguiu não conta para o limite da conta.
- O texto do pedido não é guardado no banco nem nos registos.

## O que mudar no site

- [ ] `CodigoErro` em `src/types/api.types.ts`: acrescentar os quatro códigos novos.
- [ ] `useEntrada.ts`, `FormularioEntrada.tsx` e a descrição de `app/entrar/page.tsx`: trocar "link" por "código".
- [ ] Campo do código: `inputMode="numeric"`, `autoComplete="one-time-code"`, aceitar colar. Botões para reenviar (ativo após `reenviarEmSegundos`) e corrigir o email.
- [ ] Página de criar conta, com nome, email, morada, concelho pesquisável e aceitação dos termos.
- [ ] Cabeçalho com sessão: conta e sair, em vez de "Entrar".
- [ ] Página da conta: mudar nome, morada e tipo; apagar a conta.
- [ ] `lib/http.ts` só tem `enviar` (POST): faltam PATCH, PUT e DELETE.
- [ ] **Antes de abrir ao público:** `/privacidade` e `/termos` dizem que não há contas, cookies nem recolha de nome e email. Rever os textos e depois mudar `TERMOS_VERSAO` em `backend/src/config/conta.ts`.

## Carros do distrito primeiro

Enviar o parâmetro opcional `concelho` com o código do concelho da conta (`conta.morada.concelho.codigo`). Sem conta, pode vir de uma lista feita com `GET /api/concelhos`. É uma só consulta: a resposta já vem ordenada e o site só separa os grupos.

- `GET /api/mercado/veiculos?...&concelho=1308`
- `POST /api/avaliacoes` com `"concelho": "1308"` no corpo

Cada veículo traz dois campos novos:

```ts
distrito: string | null;    // um dos 18 distritos, "Madeira" ou "Açores"; null se o anúncio não o diz
distanciaKm: number | null; // 0 no distrito da pessoa; null sem concelho ou sem distrito
```

E a resposta traz as contagens, para os títulos dos grupos. É `null` se não for enviado o concelho:

```ts
proximidade: { distrito: string; noDistrito: number; fora: number; semDistrito: number } | null;
```

- **Grupos:** `distanciaKm === 0` é "No seu distrito"; os outros são "Mais longe". Não ordenar de novo.
- **Em `/mercado/veiculos`:** dentro de cada distrito, do mais barato para o mais caro. As contagens são de todas as páginas, por isso a primeira página pode trazer só carros do distrito.
- **Em `/avaliacoes`:** até 12 carros do distrito e até 12 de fora, para haver sempre os dois grupos. O preço de mercado continua a usar o país todo.
- **Distância:** é aproximada, em linha reta, do concelho da pessoa ao centro do distrito do carro. Escrever "a cerca de 270 km" e nunca indicar a cidade do carro, que não se conhece.
- Enquanto `distrito` vier a `null` em todos, ainda não houve recolha com a região. No ambiente de QA já vem preenchido.

## Loja e permissões

O lojista tem uma loja, criada quando passa a profissional, e convida vendedores e gerentes para ela. Só ele nomeia, convida e suspende gerentes; o gerente convida e suspende vendedores, e nunca mexe noutro gerente nem no dono. Cada pessoa está numa só loja.

| Permissão | Particular | Vendedor | Gerente | Lojista |
|---|---|---|---|---|
| `consultas:proprias` | Sim | Sim | Sim | Sim |
| `conta:editar` | Sim | Sim | Sim | Sim |
| `garagem:usar` | Sim | Sim | Sim | Sim |
| `conta:tipo` | Sim | Não | Não | Sim |
| `chat:conversar` | Sim | Sim | Sim | Sim |
| `chat:usar` | Não | Sim | Sim | Sim |
| `processos:usar` | Não | Sim | Sim | Sim |
| `chat:grupos` | Não | Não | Sim | Sim |
| `colaboradores:gerir` | Não | Não | Sim | Sim |
| `consultas:loja` | Não | Não | Sim | Sim |
| `processos:decidir` | Não | Não | Sim | Sim |
| `mercado:ver` | Não | Não | Sim | Sim |
| `stock:gerir` | Não | Não | Sim | Sim |
| `loja:editar` | Não | Não | Não | Sim |
| `colaboradores:funcoes` | Não | Não | Não | Sim |
| `quadro:editar` | Não | Não | Não | Sim |

A garagem e o ficheiro do stock estão em [GARAGEM.md](GARAGEM.md).

A tabela está em `src/config/permissoes.ts`. Para reservar uma rota, juntar `exigirPermissao('...')` depois de `exigirSessao`. A loja vem sempre da sessão (`lojaDe(res)`), nunca do pedido. No site, `pode(conta, '...')` escolhe o que se mostra, mas quem recusa é a API.

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /api/loja/colaboradores` | | `{ colaboradores, convites }` |
| `PUT /api/loja/colaboradores/:id/funcao` | `{ funcao: "vendedor" \| "gerente" }` | `null`. Só o lojista. A pessoa recebe um aviso no site e por email |
| `POST /api/loja/convites` | `{ email, funcao? }`. Sem `funcao`, é vendedor | O convite, com `funcao`. Repetir reenvia com um link novo, e o anterior deixa de abrir |
| `DELETE /api/loja/convites/:id` | | `null` |
| `PUT /api/loja/colaboradores/:id/acesso` | `{ ativo }` | `null`. `false` suspende |
| `PUT /api/loja/colaboradores/:id/limite` | `{ limite: number \| null }` | `null`. O limite de compra da pessoa. Avisa, não impede |
| `GET /api/loja/consultas?colaborador=&pagina=` | | `(Consulta & { autor: { id, nome } })[]`, 20 por página, com `meta: { total, pagina, paginas }` |
| `POST /api/convites/ver` | `{ token }` | `{ loja, convidadoPor, email, funcao, expiraEm }`. Sem sessão |
| `POST /api/convites/aceitar` | `{ token, nome, morada, aceitaTermos: true }` | `Conta`, com o cookie da sessão. Não pede código: o link só foi para o email convidado |

- **Convite:** só para emails sem conta. Vale 7 dias e serve uma vez. O link é `SITE_URL/convite#token`: o que vem depois do `#` não chega aos registos do servidor. Reenviar só ao fim de um minuto; até 30 por dia e 50 pessoas por loja.
- **Suspender** fecha logo as sessões e o chat. Os dados ficam, e reativar devolve o acesso. Uma pessoa suspensa que queira apagar a conta tem de o pedir pelo contacto do site.
- **Consultas:** o lojista e os gerentes veem as feitas dentro da loja. As de antes de a pessoa entrar são privadas, e só quem as fez as pode renomear, partilhar, cancelar ou reativar.
- **Fechar a loja** (apagar a conta do lojista, ou voltar a particular) apaga o chat, os ficheiros e os convites. Os vendedores e gerentes passam a particulares e ficam com as suas consultas.

O chat da loja está em [CHAT.md](CHAT.md). O quadro, as colunas à medida e o desempenho estão em [PROCESSOS.md](PROCESSOS.md).

## Preferências

Os pedidos de propostas a stands estão em [PARTICULARES.md](PARTICULARES.md). Cada opção vem a `null` quando não se aplica à conta.

| Pedido | Corpo | Resposta |
|---|---|---|
| `GET /api/conta/preferencias` | | `{ stands: "perguntar" \| "nunca" \| null, resumo: boolean \| null, pedidos: boolean \| null }` |
| `PATCH /api/conta/preferencias` | `{ stands?, resumo?, pedidos? }` | O mesmo |

- `stands`: se o particular vê a opção de pedir propostas. A data da escolha fica em `conta.partilha_stands_em`. No banco pode haver `sempre`, de antes; vale `perguntar`.
- `resumo`: o resumo semanal da loja, em [MERCADO.md](MERCADO.md).
- `pedidos`: se quem gere a loja recebe por email os pedidos dos particulares. No site aparecem sempre.

## Notificações

O sino do site do site, para todas as contas. Cada uma só vê as suas.

| Pedido | Corpo | `dados` |
|---|---|---|
| `GET /api/notificacoes` | | As 20 mais recentes, com `meta: { porLer }` |
| `PUT /api/notificacoes/lidas` | `{ ate }`, o `id` da mais recente que se viu | `null`. As que chegaram entretanto ficam por ler |
| `DELETE /api/notificacoes/:id` | | `null`. Só elimina as próprias |
| `DELETE /api/notificacoes?ate=` | `ate` obrigatório, o `id` da mais recente que se viu | `null`. As que chegaram entretanto ficam |

| `tipo` | Quem recebe | Email |
|---|---|---|
| `convite-aceite` | O dono da loja e quem convidou | Não |
| `funcao` | A pessoa a quem mudaram a função | Sim |
| `avaliacao-pedida` | O lojista e os gerentes | Só aos gerentes ou, se não houver, ao lojista |
| `avaliacao-decidida` | Quem fez a consulta | Sim |
| `processo-mudou` | Quem fez a consulta ou, se foi essa pessoa a mudá-la, o lojista e os gerentes | Não |
| `mensagem` | Os outros da conversa. Um por conversa, com o total por ler e sem o texto. Sai ao ler | Não |
| `garagem-valor` | O dono do carro ou, numa loja, quem gere o stock | Sim |
| `garagem-tendencia` | O particular dono do carro | Sim |
| `garagem-lembrete` | O dono do carro ou, numa loja, quem gere o stock | Sim |
| `garagem-parado` | Quem gere o stock da loja | Sim |
| `stock-estado` | Quem gere o stock da loja | Só quando fica concluído |
| `mercado-aviso` | Quem criou o aviso | Não |
| `resumo-semanal` | O lojista e os gerentes que o querem | Sim |
| `pedido-cliente` | O lojista | Já não se cria. Ficam só os antigos |
| `solicitacao-nova` | Quem tem `solicitacoes:gerir` na loja | Sim, se não os desligou. Sem o contacto do cliente (ver `PARTICULARES.md`) |
| `solicitacao-enviada` | O particular que fez o pedido: quantos stands foram avisados | Não |
| `solicitacao-pergunta` | O particular que fez o pedido | Sim, uma vez ao fim de 60 dias |
| `solicitacao-fase` | O particular que fez o pedido | Só quando um stand aceita e quando chega a proposta |
| `pedido-atribuido` | Quem fica a tratar do pedido na loja | Sim. Sem o contacto do cliente |
| `pedido-resposta` | Quem trata do pedido na loja | Só quando o cliente quer falar. Sem o contacto dele |
| `pedido-encerrado` | Quem tratava do pedido, quando o cliente o encerra | Não |

- **Criar um aviso novo:** juntar o assunto em `types/notificacao.types.ts` e em `notificacao_tipo` (`schema.sql`), e gravá-lo dentro de `comAvisos`, na mesma transação do que aconteceu.
- O email segue pela fila `aviso`, tratada por `npm run fila`. Na fila só fica o `id` do aviso.
- Quem está ligado ao chat recebe `{ tipo: "notificacao", assunto }`, sem dados, e pede a lista. Os outros veem ao abrir ou voltar à página.
- São apagados ao fim de 90 dias, com a loja, ou com a conta da pessoa de quem falam.

## Emails

Todos os emails usam o modelo `montarEmail` em `src/hooks/email.hook.ts`: topo com o stand (ou `topo: 'garagem'` e `'mercado'`), título, código opcional numa matrícula, `ficha` opcional com os dados de um carro, notas e rodapé. Para um email novo, criar uma função como `emailCodigo` e não escrever HTML à parte. As cores são as de `frontend/src/app/globals.css`; se mudarem no site, mudar também lá.

As imagens estão em `src/correio/imagens/` e vão dentro do email. Os `.svg` são os originais; depois de os alterar, é preciso exportar de novo os `.png`.
