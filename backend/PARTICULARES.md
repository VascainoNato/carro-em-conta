# A parte do particular, ligada aos lojistas

O processo: consulta → autorização → stands avisados → o stand aceita e simula, pela ordem que quiser → usa a consulta → propõe → o particular aceita falar → chat → negócio fechado.

| Fase | O que entrega | Estado |
|---|---|---|
| 1 | Conta para ver o resultado, e a intenção da pessoa | Feita (29/12/2026) |
| 2 | Solicitação aos stands, com autorização e histórico | Feita (29/12/2026) |
| 3 | Mapa de Portugal com as solicitações, para o lojista | Feita (29/12/2026) |
| 4 | O stand aceita, atribui, avalia e propõe | Feita (29/12/2026) |
| 5 | Chat entre particular e stand, e o quadro do particular | Feita (29/12/2026) |
| 6 | Mercado e Garagem do particular, com avisos de tendência | Feita (29/12/2026) |
| 7 | Lembretes de IUC, inspeção e seguro | Feita (29/12/2026) |
| 8 | Avaliação de um anúncio, pelo link | Feita (29/12/2026) |
| 9 | Revisão completa e relatório final | Feita (29/12/2026) |
| 10 | Simular antes de responder, local da morada no mapa e filtros | Feita (30/12/2026) |

## Fase 1. Conta para ver o resultado, e a intenção

**Os resultados exigem sessão:** `/api/avaliacoes`, `/api/comparacoes`, `/api/simulacoes` e `/api/mercado` respondem `401 SEM_SESSAO`. Continuam abertos `/api/catalogo` e `/api/pesquisa`, que a página inicial e os formulários usam. O bilhete da fila também pede as contas do PDF. Os links públicos (`/partilha/…`) abrem sem conta, porque já têm o resultado guardado.

**A consulta à espera** (`consulta_pendente`, `pendente.service.ts`):

| Pedido | Sessão | O que faz |
|---|---|---|
| `POST /api/consultas-pendentes` | Não | Mesmo corpo de `POST /api/conta/consultas`. Guarda o pedido, sem resultado, e põe o cookie `pendente` (`httpOnly`, 7 dias). A nova substitui a anterior |
| `POST /api/consultas-pendentes/abrir` | Sim | Faz as contas, põe a consulta no histórico e devolve-a. `null` se não havia nenhuma |

- No banco fica só o hash do segredo. Sem o cookie desse browser, ninguém a abre.
- Só se apaga depois de estar no histórico: uma falha não a perde. Ao fim de 7 dias, a limpeza da fila apaga-a.
- Limite: `PENDENTES_POR_IP` por hora.
- No site: `usePendente.ts` decide se segue ou se guarda; `trazerPendente()` corre ao entrar, ao criar conta e ao aceitar um convite; `abrirPainel()` abre o resultado em vez do painel.
- Na calculadora, a consulta aberta assim continua a guardar as contas, enquanto não tiver nenhumas e for do próprio dia.

**A intenção** (`interesse`, colunas `intencao` e `prazo` de `consulta`):

- `{ intencao: "negocio", prazo: "imediato" | "1-mes" | "3-meses" | "sem-data" }` ou `{ intencao: "valor", prazo: null }`.
- Segue em `POST /api/conta/consultas`, só nas de comprar e vender. Muda-se com `PUT /api/conta/consultas/:id/interesse`.
- Só o particular a tem. A de um profissional é ignorada.
- Fica fora de `pedido`: mudá-la não cria outra consulta. Repetir a consulta sem a dizer não a apaga.

## Fase 2. Solicitação aos stands

Um particular pede propostas a partir de uma compra ou venda, com um prazo. O modelo pode estar por escolher ("todos os modelos"): o stand ajuda, e avalia qualquer modelo da marca. **Fechado ao público por omissão:** fora deste computador só funciona com `PARTILHA_STANDS=sim`, depois da validação jurídica dos textos de `/privacidade` e `/termos`.

| Pedido | O que faz |
|---|---|
| `GET /api/solicitacoes/opcoes?consulta=` | Se se pode pedir, se só falta dizer a intenção (`faltaIntencao`), a zona da morada, as zonas que há e a solicitação por encerrar |
| `GET /api/solicitacoes/alcance?zonas=Porto,Braga` | A quantos stands chega hoje. Sem `zonas`, Portugal inteiro |
| `POST /api/solicitacoes` | `{ consulta, zonas: string[] \| null, confirmo: true }`. Sem `confirmo`, nada segue |
| `GET /api/solicitacoes` | As da pessoa, com páginas. As que decorrem vêm primeiro. Filtros: `estado`, `operacao`, `dataMin` e `dataMax` |
| `PATCH /api/solicitacoes/:id` | `{ estado: "aberta" \| "pausada" \| "encerrada" }`. Encerrada não volta |
| `POST /api/solicitacoes/:id/manter` | "Ainda tenho interesse" |

- **Permissões:** `solicitacoes:fazer` (particular) e `solicitacoes:gerir` (responsável e gerentes, que recebem os avisos).
- **Tabelas:** `solicitacao`, `atendimento` (uma linha por loja a que chegou: sem ela, a loja não o vê) e `loja_distrito` (sem linhas, a loja atende o distrito da morada).
- **A quem chega:** às lojas que atendem algum dos distritos escolhidos. Não há limite de lojas.
- **O que a loja vê antes de aceitar:** veículo, concelho, comprar ou vender, prazo, primeiro nome e o ponto da morada no mapa (ver a Fase 10). Nunca o apelido, o email nem a morada escrita. O veículo é copiado sem preços.
- **O particular recebe o aviso `solicitacao-enviada`**, com quantos stands foram avisados e de que distritos. Retomar um pedido em pausa não o repete.
- **Limites:** uma por encerrar para cada carro e operação; `SOLICITACOES_POR_DIA` por pessoa. Repetir o mesmo modelo dentro de `DIAS_ENTRE_EMAILS` avisa só no site.
- **Ao fim de `DIAS_PARA_PERGUNTAR` dias** pergunta-se uma vez se ainda há interesse. Nada se encerra sozinho.
- Com uma solicitação por encerrar, não se cancela a consulta, não se passa a "só saber o valor" nem se muda para profissional. Apagar a conta apaga tudo, incluindo os avisos nas lojas.
- **Fila:** estes emails têm prioridade mais baixa do que os outros avisos.
- `pedido_stand` ficou só com o que já lá estava, e apaga-se ao fim de 90 dias, como antes.

## Fase 3. Mapa das solicitações, para o lojista

**Mercado → Solicitações** (`/painel/mercado?ver=solicitacoes`), para quem tem `solicitacoes:gerir`. A loja é sempre a da sessão.

| Pedido | O que faz |
|---|---|
| `GET /api/loja/solicitacoes` | A lista, com páginas. Filtros: `estado` (um ou vários de `enviada`, `tratar`, `ignorada`, `concluida` e `encerrada`, separados por vírgulas; sem nada, `enviada,tratar`), `operacao`, `prazo`, `marca`, `distancia` (25, 50, 100 ou 200 km), intervalos `data`, `ano` e `km` (`dataMin`, `dataMax`…), `zona` e `concelho` |
| `GET /api/loja/solicitacoes/mapa` | Quantos há em cada concelho, um ponto por pedido (até `PONTOS_NO_MAPA`), as marcas e os distritos da loja. Mesmos filtros, sem `zona` nem `concelho` |
| `GET /api/loja/solicitacoes/:id` | Um pedido |
| `PATCH /api/loja/solicitacoes/:id` | `{ estado: "ignorada" \| "enviada" }`. Não atender, ou voltar atrás. A pessoa não é avisada |
| `PUT /api/loja/solicitacoes/distritos` | `{ zonas: string[] }`. Pelo menos um |

- **Quem não pode ver recebe `404`**, igual para um pedido de outra zona, em pausa, encerrado ou que não existe. Os terminados aparecem só na lista e no mapa, sem nome nem contacto, e não se abrem.
- **O que sai da API:** veículo, comprar ou vender, prazo, concelho, distância, primeiro nome, ponto no mapa e há quantos dias espera. Nunca o apelido, o contacto, a morada escrita nem os preços.
- **A distância** é em linha reta, entre o centro do concelho da loja e o ponto do pedido ou, sem ele, o centro do concelho.
- **Sem ponto**, o site desenha o pedido dentro do concelho e diz que o local é aproximado.
- **Pedidos anteriores:** ao abrir a lista ou o mapa, a loja recebe os que já estavam abertos nos distritos que atende.

**O mapa em 3D** usa o MapLibre (licença BSD), só com os nossos limites: `frontend/public/mapa/*.json` e `frontend/src/lib/mapa.lugares.json`. Sem WebGL, ou se falhar, fica o desenho plano de `frontend/src/lib/mapa.dados.json`. Os três são feitos por `frontend/scripts/mapa.mjs`. Não há serviços externos.

- **Mover o mapa não muda nada:** só carregar numa zona filtra a lista, e só "Atender este distrito" ou "Deixar de atender", com confirmação, muda o que a loja recebe.
- **Pedidos novos** chegam pela ligação em direto do painel (aviso `solicitacao-nova`). O site compara com os que já tinha visto e anuncia só os que faltavam.

- Fonte: Direção-Geral do Território (DGT), Carta Administrativa Oficial de Portugal, licença CC BY 4.0. O site mostra a fonte e as alterações, como a licença pede.
- Continente: edição de 2025, da API oficial (`ogcapi.dgterritorio.gov.pt`). Madeira e Açores: a mesma carta, por uma cópia pública (`github.com/nmota/caop_GeoJSON`, ficheiro de maio de 2025), porque a API não tem as ilhas. A edição exata das ilhas não vem indicada.
- Os 308 códigos são os mesmos da tabela `concelho`.

## Fase 4. O stand aceita, atribui, avalia e propõe

`solicitacoes:gerir` (responsável e gerentes) aceita e atribui. `solicitacoes:atender` (também o vendedor) trata só dos que lhe derem.

| Pedido | O que faz |
|---|---|
| `POST /api/loja/solicitacoes/:id/aceitar` | `{ responsavel }`. Fica o primeiro a aceitar na loja; o segundo recebe `409 PEDIDO_MUDOU` |
| `PUT /api/loja/solicitacoes/:id/responsavel` | Passar o pedido a outra pessoa da loja, que é avisada |
| `POST /api/loja/solicitacoes/:id/desistir` | Deixar de tratar. Não tem volta |
| `GET /api/loja/solicitacoes/por-avaliar` | Os aceites que ainda não têm consulta, para o quadro |
| `POST /api/conta/consultas` com `solicitacao` | Uma simulação da loja sobre o pedido (ver a Fase 10). O site preenche-a ao contrário: se o cliente vende, a loja compra |
| `POST /api/loja/solicitacoes/:id/consulta` | `{ consulta }`. Responder com essa simulação |

- **Contacto:** nome e email só saem enquanto a loja trata do pedido (`A_TRATAR`), e só para quem o gere ou o tem atribuído.
- **Fases:** `config/solicitacoes.ts`. Só andam para a frente e seguem o quadro da loja (`FASE_DO_QUADRO`). "Proposta recebida" só com uma proposta enviada mesmo.
- **O particular nunca vê** quem trata, o máximo, o lucro, as notas, nem uma recusa do gerente. Vê o stand, a fase e o preço da proposta.
- **Emails ao particular:** só ao aceitar e ao chegar a proposta (`FASES_POR_EMAIL`). O resto aparece no site.
- **A consulta que responde a um pedido** não se cancela sem antes deixar de o tratar (`409 PEDIDO_ACEITE`), e nunca se junta a outra igual.
- **Preço certo ou intervalo:** a loja escolhe. Num intervalo, `proposta.preco_de` guarda o primeiro valor e `preco` o segundo. Ao comprar, o segundo não passa do máximo aprovado; ao vender, o primeiro não desce do mínimo.
- **De que lado está a loja:** a quem quer comprar, a loja vende, mesmo que as contas sejam as de ainda ir comprar o veículo (`outrasContas`). Nesse caso o máximo da compra não limita a proposta, e o lucro mostrado conta que a loja paga esse máximo.
- **Responder a partir da proposta:** em `/proposta/:codigo`, quem fez o pedido fala com o stand ou diz que não tem interesse. Sem sessão, o site pede para a iniciar.
- **Apagar a conta do particular:** os dados dele saem das lojas e as propostas deixam de abrir.
- **A lista "A tratar"** abre com o país inteiro, para não esconder pedidos já aceites noutro distrito.

## Fase 5. Chat entre particular e stand, e o quadro do particular

**Os meus pedidos** (separador de Consultas, `/painel/consultas?aba=pedidos`): um cartão por stand que respondeu, em cinco colunas. Não se arrasta. Um pedido sem nenhum stand a tratar dele tem um cartão próprio.

| Pedido | O que faz |
|---|---|
| `GET /api/solicitacoes/quadro` | As colunas `espera`, `avaliacao`, `proposta`, `conversa` e `terminados`, com os `PEDIDOS_NO_QUADRO` pedidos mais recentes. Aceita `operacao` e `dias` (desde o dia do pedido) |
| `POST /api/solicitacoes/:id/respostas` | `{ atendimento, resposta, mensagem }`. `mensagem` só conta ao falar, e é opcional. Devolve a solicitação. `409 PEDIDO_MUDOU` se o stand mudou de fase entretanto |

| Resposta | De que fase | O que acontece |
|---|---|---|
| `falar` | Proposta | Abre a conversa com a proposta e a mensagem que a loja lhe juntou e, a seguir, a primeira mensagem do particular. O site propõe os dois textos, e ambos se podem mudar. Não é aceitar o preço, e o site diz isso. Segue email a quem trata do pedido |
| `recusar` | Proposta ou conversa | O stand deixa de ver o contacto e não pode enviar outra proposta. A conversa fica só de leitura |
| `confirmar` | Negócio dado como feito pelo stand | Negócio feito. O site pergunta se quer encerrar a solicitação aos outros stands |
| `ainda-nao` | A mesma | Volta à conversa, e o stand é avisado |

**A conversa** (`conversa.tipo = 'cliente'`, uma por stand e pedido):

- Entram o particular, quem trata do pedido e o responsável da loja. Se o pedido passar a outra pessoa, ela entra e a anterior sai.
- Seguem mensagens, ficheiros, consultas e as propostas novas, que entram sozinhas.
- Deixa de se poder escrever quando o pedido é encerrado, o stand desiste ou o particular não tem interesse. Com o negócio feito, continua aberta.
- **Permissões:** `chat:conversar` abre as próprias conversas, e todos a têm. `chat:usar` é o chat da equipa. O particular recebe `403` na lista de pessoas, nas conversas a dois e nos grupos, e `404` numa conversa que não é dele.
- **A um cliente nunca seguem** as contas da loja nem o nome que ela deu à consulta, peça o site o que pedir. Ele recebe o resumo e o PDF.
- Um particular pode enviar uma consulta sua ao stand com quem fala, em **Partilhar**. Começa sem os valores dele.
- Os ficheiros que o particular envia ficam na pasta da loja, até `CLIENTE_BYTES`. Apagar a conta apaga-os do disco.

**No banco:** `conversa.atendimento_id` e `mensagem.proposta_id` são novas; os tipos de `atendimento`, `conversa` e `notificacao` foram alargados.

## Fase 6. Mercado e Garagem do particular

- **Mercado:** o particular passa a ter `mercado:ver`. Vê o mesmo ecrã que a loja, a começar na zona da morada, e pode criar avisos para modelos e ver a evolução deles. O resumo semanal continua só para lojas, com a permissão `resumo:receber`.
- **Garagem:** em cada carro, **Avisar de subidas e descidas**. Avisa no site e por email quando, em 30 dias, o preço de mercado muda 5% ou mais, ou o número de anúncios muda 20% ou mais. Traz os números e não diz o que fazer.
- **Relatório do carro em PDF:** valor, evolução, semelhantes, ano, quilómetros e oferta na zona. O nome que a pessoa deu ao carro não aparece.
- O aviso de tendência e o relatório são só para particulares. As lojas mantêm a sua gestão de stock.

Pormenores em [GARAGEM.md](GARAGEM.md) e [MERCADO.md](MERCADO.md).

**No banco:** `viatura.tendencia`, `viatura.tendencia_desde`, a tabela `mercado_valor` e o tipo de notificação `garagem-tendencia`.

## Fase 7. Lembretes de IUC, inspeção e seguro

Em cada carro da garagem, para particular e loja, e sempre opcionais. Avisa 30 e 7 dias antes, no site e por email; no seguro, também 45 dias antes. Guarda-se a data da matrícula, nunca o número.

| | O que se faz | Fonte |
|---|---|---|
| **IUC** | 2027: outubro, ou julho e outubro acima de 500 €. Desde 2028: abril até 100 €, abril e outubro até 500 €, abril, julho e outubro acima disso. Quem não sabe o total é avisado em todos | Decreto-Lei 161/2026 e Portal das Finanças |
| **Inspeção** | Ligeiros de passageiros: aos 4, 6 e 8 anos, depois todos os anos. Nos outros veículos, a pessoa indica a data | gov.pt |
| **Seguro** | A pessoa indica a data de renovação | Decreto-Lei 72/2008 |

- As regras estão só em `config/lembretes.ts`. `LIGADOS` desliga cada uma sem mexer no resto.
- **Por confirmar:** as regras das motos, os textos originais dos diplomas da inspeção e se o Decreto-Lei 72/2008 mudou entretanto.

**No banco:** a tabela `viatura_lembrete` e o tipo de notificação `garagem-lembrete`.

## Fase 8. Avaliação de um anúncio

Em **Comparar**, o separador **Avaliar um anúncio** (`/comparar?ver=anuncio`): colar o link, confirmar o carro e ver o resultado.

**O servidor nunca abre a página do anúncio.** `POST /api/anuncios/ler` (`{ link, texto }`, sem sessão, com limite por hora e por IP) faz isto:

1. Procura o link na nossa base, por `link_anuncio(url)`. Encontra o mesmo anúncio com ou sem `www`, `m.` e parâmetros. Se o tiver, devolve os dados, o preço, as mudanças de preço e há quantos dias o vemos.
2. Se não o tiver, lê o que o próprio link diz e o título ou texto que a pessoa colar. Só saem marca, modelo, ano, quilómetros, combustível, caixa e preço. **O texto não é guardado**, porque pode ter nomes e telefones.

A pessoa corrige sempre antes de comparar.

- **Resultado:** abaixo, dentro ou acima do mercado, com este anúncio marcado na régua, nos gráficos e no PDF. O próprio anúncio não conta para o preço de mercado.
- **São precisos 3 carros semelhantes**, sem contar com ele. Com menos: "Não foi possível fazer a comparação, por falta de dados".
- Fica no histórico com o tipo `anuncio`, com filtro, cor e ícone próprios. Sem sessão, guarda-se e pede-se conta, como nas outras.
- Há sites cujo link não diz nada do carro, como o Piscapisca e o Carmine. Aí é preciso o texto, ou preencher à mão.

**No banco:** função `link_anuncio`, índice `anuncio_link` (criá-lo pára as escritas em `anuncio` por momentos: aplicar fora da recolha) e a regra de `consulta.tipo_lista`.

## Fase 10. Simular antes de responder, e o local no mapa

**A simulação** é uma consulta normal da loja, com `consulta.atendimento_id` a dizer de que pedido é.

- Pode fazer-se **antes ou depois de aceitar**, e as vezes que se quiser. O cliente não é avisado, a fase não muda e a consulta não entra no quadro.
- Antes de aceitar, simula quem tem `solicitacoes:gerir`. Depois, quem ficou responsável. Simular não mostra o apelido nem o email.
- `POST /api/loja/solicitacoes/:id/consulta` faz tudo de uma vez: aceita o pedido, se ainda não estava aceite, liga-lhe a consulta e passa-o a "avaliar". Repetir não faz nada.

**O local da morada** (`services/morada.service.ts`, `hooks/local.hook.ts`):

- Para fora vai **só o código postal**, para a GEO API PT. A rua e o número comparam-se aqui. O que a fonte devolve fica em `codigo_postal`.
- `precisao` diz até onde se chegou: `porta`, `rua`, `postal` (centro do código postal), `zona` (centro dos 4 primeiros dígitos) ou `concelho` (sem ponto). Se a fonte falhar, o pedido segue na mesma.
- `PRECISAO_NO_MAPA`, em `config/local.ts`, é a precisão máxima. Para mostrar menos, muda-se só esse valor.
- **Pedidos de antes desta mudança** têm `precisao` a `null`: as lojas veem só o concelho, sem nome, porque foi só isso que a pessoa autorizou.
- Quando o pedido termina para a loja, o nome e o ponto deixam de sair.

**O tempo de espera** conta desde que o pedido chegou à loja até ela o aceitar. `DIAS_DE_ESPERA`, em `config/solicitacoes.ts`: verde até 1 dia, amarelo dos 2 aos 4, vermelho com "!" a partir dos 5.

**Antes de abrir ao público**, a validação jurídica tem de incluir este ponto: qualquer stand da zona vê onde fica a morada antes de aceitar, e as contas de stand não são verificadas. Até lá, `PARTILHA_STANDS` continua desligada fora deste computador.

**No banco:** coordenadas e portas em `codigo_postal`; `latitude`, `longitude` e `precisao` em `solicitacao`; `consulta.atendimento_id`; e o tipo de notificação `solicitacao-enviada`. Só acrescenta.
