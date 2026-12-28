# TabelAuto

Diz se compensa comprar ou vender um carro usado em Portugal, a partir dos preços anunciados.

- `backend/`: API em Express e coletor de anúncios (processos separados, mesmo PostgreSQL)
- `frontend/`: site em Next.js

## Desenvolver com dados inventados (QA)

Na primeira vez, copiar `backend/.env.example` para `backend/.env` (tem a senha do PostgreSQL) e `backend/.env.qa.example` para `backend/.env.qa` e preencher o `CODIGO_SEGREDO`, que em QA começa por `qa-`.

Precisa de Node 22.12 ou superior e do Docker ligado.

```bash
cd backend && npm install
docker compose up -d --wait              # PostgreSQL na porta 5433 e emails em http://localhost:8025
npm run qa:semear                        # refaz o banco carros_qa com 30 dias de mercado inventado
npm run qa:dev                           # API em http://localhost:3333
cd ../frontend && npm install
npm run dev                              # site em http://localhost:3100, noutro terminal
```

Opcional, em `backend/`: `npm run qa:servidor` imita os três sites em `localhost:3399`. Com ele ligado, a ligação "ver origem" abre e `npm run qa:recolher` faz uma recolha completa.

As fontes `standvirtual_mock`, `piscapisca_mock` e `olx_mock` só falam com a própria máquina. As referências `SIM-QC-*` são de teste e não autorizam nenhum site real.

## Dados reais de Portugal (TheCarApi)

A chave fica em `backend/.env`, em `THECARAPI_CHAVE`. Só são pedidos anúncios de Portugal, das pesquisas em `backend/src/config/modelos.ts`: 57 pesquisas, com marcas inteiras (Toyota, Dacia, Kia, Volvo...) e os modelos principais das marcas maiores.

```bash
npm run bd                                                # cria as fontes, bloqueadas
npm run testar-fonte -- thecarapi_mini                    # 1 pedido, não grava nada
npm run autorizar -- thecarapi "referência da autorização"  # desbloqueia a gravação
npm run recolher -- thecarapi_toyota thecarapi_kia        # recolhe só as indicadas; sem nomes, todas
```

Cada 100 anúncios custam 1 pedido. A lista completa gasta cerca de 1600 pedidos, e o teste gratuito permite 500 por dia e 3000 por mês. Por isso o agendador recolhe por turnos: primeiro as pesquisas novas, depois as mais antigas, e divide os pedidos pelos dias que faltam no mês. Com outro plano, mudar `THECARAPI_POR_DIA` e `THECARAPI_POR_MES` no `.env`.

Com 3000 pedidos por mês, cada pesquisa só é atualizada de 16 em 16 dias, mais ou menos. Os preços, os dias anunciado e as saídas do mercado ficam menos exatos.

`npm run agendar` recolhe todos os dias, a partir da hora em `HORA`. Se o Mac estiver a dormir a essa hora, recolhe quando acordar. O programa tem de ficar aberto.

A TheCarApi entrega também anúncios que já não encontra nos sites. Só contam os vistos nos últimos 3 dias (`DIAS_SEM_SER_VISTO`).

Os Mini são separados por versão e carroçaria (`src/config/mini.ts`). Quando o título não bate certo com o combustível e a potência, ficam em "versão não indicada".

### Versões e desportivos

As regras estão em `backend/src/config/versoes.ts` e leem o título do anúncio.

- **Versões da BMW e da Mercedes** (320d, A 180 d, C 300 de): ficam na coluna `variante`. Na API o modelo pode ser `serie 3` (todas) ou `serie 3 320d` (só essa). O que o título não diz fica sem versão e só conta em "todas".
- **Desportivos** (M3, A 45 AMG, Golf GTI, Civic Type R, Mégane RS...): são um modelo à parte, porque custam muito mais. Os M340i, "M Sport", "R-Line" e "ST-Line" continuam no modelo normal, e também os que têm potência a menos para serem o desportivo.

Para acrescentar um desportivo, juntar uma linha a `DESPORTIVOS`, com a potência mínima, e correr `npm run bd`, que acerta os anúncios já gravados.

Depois de atualizar o código é preciso reiniciar `npm run agendar`, porque não recarrega sozinho.

Avisos que `/avaliacoes` pode devolver em `avisos`:

- foram juntas versões parecidas, porque havia menos de 8 carros da versão escolhida;
- há tão poucos carros da versão que não se dá preço, e sugere-se comparar com todas;
- o intervalo de anos é muito largo: 8 anos ou mais (`ANOS_INTERVALO_LARGO`; o site tem o mesmo valor em `lib/intervalo.ts`, para perguntar antes de pesquisar);
- foram pesquisados todos os modelos da marca, ou há poucos carros dentro do intervalo pedido;
- os preços são muito diferentes entre si: o terceiro quartil passa o dobro do primeiro (`DISPERSAO_MAXIMA` em `src/config/regras.ts`).

**Intervalos e todos os modelos.** Em `/avaliacoes`:

- `modelo: null` são todos os modelos da marca. Tem de vir escrito; a resposta traz `porModelo`, com o preço de cada um.
- No lugar de `ano` e de `km` podem vir `anoMin`/`anoMax` e `kmMin`/`kmMax`. Basta um dos lados. O valor exato e o intervalo ao mesmo tempo são `PEDIDO_INVALIDO`, tal como um pedido sem ano. Sem `km`, contam todos os quilómetros.
- Um intervalo nunca se alarga. Só o que é exato alarga quando há poucos carros.
- `precoMin`/`precoMax`, no lugar de `preco`: o que se pretende receber (vender) ou o orçamento (comprar). A resposta vem em `intervalo`.

`/mercado` e `/comparacoes` aceitam os mesmos limites, e sem `modelo` contam a marca toda. Aí, `km` conta os carros com quilómetros próximos.

Em `/catalogo`, as versões trazem `parte: true`: já estão contadas na linha "todas" e não se somam outra vez.

## Contas

Cria-se conta e entra-se com um código enviado por email. Não há palavra-passe. O contrato da API está em [backend/CONTA.md](backend/CONTA.md).

Um profissional pode convidar vendedores e gerentes para a sua loja e falar com eles num chat interno. As permissões de cada função estão em [backend/CONTA.md](backend/CONTA.md#loja-e-permissões) e o chat em [backend/CHAT.md](backend/CHAT.md). O quadro da loja está em [backend/PROCESSOS.md](backend/PROCESSOS.md). A garagem e o ficheiro do stock estão em [backend/GARAGEM.md](backend/GARAGEM.md), e o mercado da zona, os avisos e o resumo semanal em [backend/MERCADO.md](backend/MERCADO.md).

Quem já tinha o projeto: copiar `.env.example` para `.env`, pôr `qa-` no início do `CODIGO_SEGREDO` de `backend/.env.qa`, copiar as variáveis novas de `backend/.env.example` para `backend/.env` e correr `npm run bd`.

`backend/db/concelhos.csv` tem os 308 concelhos, com o centro geométrico da maior área de cada um. Foi calculado a partir da CAOP2025, da Direção-Geral do Território, a que pertence a informação.

A morada a partir do código postal vem da [GEO API PT](https://geoapi.pt), gratuita e sem chave. Cada código só é pedido uma vez e fica na tabela `codigo_postal`.

## Verificar

Em cada pasta: `npm test`, `npm run tipos` e `npm run lint`. No frontend, também `npm run build`.

### No browser

```bash
cd frontend && npm run test:e2e                      # tudo, em telemóvel e em computador
npm run test:e2e -- partilha --project=computador    # só um ficheiro, num só tamanho
```

Precisa do Google Chrome, do Docker ligado (`docker compose up -d --wait`, em `backend/`), de `backend/.env.qa` e do banco de QA com carros (`npm run qa:semear`).

O comando compila o site e liga uma API e um site só para os testes, nas portas 3444 e 3101. Usa o banco `carros_qa`, os emails ficam no Mailpit e os ficheiros vão para uma pasta temporária. Recusa outro banco. No fim apaga as contas que criou, que começam todas por `e2e-`. Os servidores de desenvolvimento podem ficar ligados.

Os testes estão em `frontend/e2e`. Quando um falha, a imagem do ecrã fica em `frontend/test-results`.

## Camadas

- Backend: `routes → services → models`. Só os models têm SQL. Os `hooks` são funções puras que tratam os dados.
- Frontend: `services → hooks → páginas → components`.
  - Os dados da API ficam no React Query. O que está aberto, escolhido ou escrito fica no Zustand, em `src/stores`.
  - Um componente lê hooks e stores em vez de receber props de passagem. Nunca chama a API nem o React Query diretamente.
  - Em `src/components` há uma pasta por assunto (`campos`, `menu`, `resultado`, `consultas`...), com os testes ao lado. `base` tem as peças usadas em todo o site e `ui` as do shadcn.
  - As peças simples (botões, campos, gráficos) continuam a receber props.

O lint recusa imports que saltem camadas.

## Scripts do site

O navegador só corre scripts com o nonce do pedido, criado em `frontend/src/proxy.ts`. Um `<script>` no código precisa desse nonce (ver `src/app/layout.tsx`), e `onclick="..."` no HTML e `eval` são recusados. Por isso as páginas são feitas em cada pedido, e não podem ficar guardadas numa CDN.

## Antes de usar dados reais ou ir para produção

Os sites reais estão bloqueados no banco `carros` até este trabalho estar feito.

- [ ] Autorização assinada de cada site, com pedidos por dia, caminhos permitidos e contacto técnico
- [ ] Registar cada uma: `npm run autorizar -- piscapisca "referência do documento"`
- [ ] Pôr no código os limites acordados (hoje: 2 s entre pedidos e máximo de páginas por fonte)
- [ ] `CONTACTO` verdadeiro em `backend/.env`
- [ ] Testar a leitura com `npm run testar-fonte -- <fonte>`: o HTML real ainda nunca foi lido
- [ ] Rever se o título do anúncio pode ser guardado (cláusula 3 das minutas) e por quanto tempo (24 meses, cláusula 5)
- [ ] Dicionário de versões feito com títulos reais
- [ ] Senha do PostgreSQL, HTTPS, limite de pedidos na API, cópias de segurança e registos
- [ ] Contas: fornecedor de email em `SMTP_URL`, com domínio próprio, SPF, DKIM e DMARC
- [ ] Correr `npm run bd` no banco de produção antes de publicar cada versão que mude `backend/db/schema.sql`
- [ ] Ter `npm run fila` sempre ligado num servidor, tal como `npm run agendar`: a Vercel não os corre. Sem ele, os PDF por email ficam à espera
- [ ] Contas: confirmar que o servidor da fila chega a `SITE_URL/pdf`, de onde vêm os PDF enviados por email
- [ ] Contas: `SITE_URL` com https, para o cookie ser `Secure`, e um `CODIGO_SEGREDO` só de produção
- [ ] Contas: proxy à frente do Next que escreva sempre o `X-Forwarded-For`, e só então `PROXY_INDICA_IP=sim`. Sem isso não há limite de emails por IP
- [ ] Contas: confirmar com a GEO API PT os limites e o uso comercial, que o site deles não indica, e referi-la na política de privacidade
- [ ] Contas: política de privacidade e termos revistos por um jurista, com o responsável pelos dados. O texto atual é provisório
- [ ] Chat: antivírus nos ficheiros, `PASTA_CHAT` num disco com cópias de segurança e um proxy que aceite WebSockets e corpos de 51 MB
- [ ] Confirmar a licença da CAOP2025 e mostrar a atribuição no site
- [ ] Usar `AMBIENTE=real` e um banco sem dados de QA
