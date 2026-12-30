create extension if not exists pg_trgm;
create extension if not exists unaccent;

create table if not exists fonte (
  id serial primary key,
  nome text unique not null,
  autorizada boolean not null default false,
  autorizacao_ref text                       -- contrato, email ou documento que prova a autorização
);
create table if not exists execucao (
  id bigserial primary key,
  fonte_id int not null references fonte,
  data date not null,
  estado text not null default 'a_correr',   -- a_correr | completa | parcial | falhou
  total int not null default 0,
  nota text,
  inicio timestamptz not null default now(),
  fim timestamptz
);
create table if not exists anuncio (
  id bigserial primary key,
  fonte_id int not null references fonte,
  id_externo text not null,
  url text not null,
  titulo text not null,
  marca text, modelo text, versao text, combustivel text, caixa text,
  ano int, km int,
  preco_inicial int not null,
  preco_atual int not null,
  estado text not null default 'ativo',      -- ativo | ausente | encerrado
  faltas int not null default 0,
  primeira_vez date not null,
  ultima_vez date not null,
  verificado_em date not null,               -- evita contar duas faltas no mesmo dia
  encerrado_em date,
  chave text,                                -- igual para o mesmo carro em sites diferentes
  unique (fonte_id, id_externo)
);
create index if not exists anuncio_mercado on anuncio (lower(marca), modelo, ano, estado);
create index if not exists anuncio_chave on anuncio (chave);
-- O que identifica um anúncio em qualquer forma do link, para o encontrar quando alguém o cola: o site e o código dele, ou o caminho quando não há código.
-- O índice usa a função, por isso não há coluna para preencher: o coletor não muda, e um anúncio novo encontra-se logo. Se a regra mudar, fazer "reindex index anuncio_link".
create or replace function link_anuncio(url text) returns text language sql immutable strict parallel safe as $$
  select site || '|' || coalesce(
    substring(caminho from '-(ID[0-9A-Za-z]+)(?:\.html?)?$'),
    substring(lower(caminho) from '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
    case when site in ('custojusto.pt', 'spoticar.pt', 'hatudo.pt') then substring(caminho from '-([0-9]+)$') end,
    caminho)
  from (select regexp_replace(lower(substring(url from '^[A-Za-z]+://([^/?#]+)')), '^(www|m)\.', '') site, rtrim(substring(url from '^[A-Za-z]+://[^/?#]+([^?#]*)'), '/') caminho) x $$;
create index if not exists anuncio_link on anuncio (link_anuncio(url));
create table if not exists historico_preco (
  anuncio_id bigint not null references anuncio on delete cascade,
  data date not null,
  preco int not null,
  primary key (anuncio_id, data)
);
create table if not exists recolha (         -- dados da noite, apagados depois da comparação
  execucao_id bigint not null references execucao on delete cascade,
  id_externo text not null, url text not null, titulo text not null, preco int not null,
  ano int, km int, marca text, modelo text, versao text, combustivel text, caixa text, chave text,
  primary key (execucao_id, id_externo)
);
create table if not exists catalogo (        -- modelos com anúncios, refeito no fim de cada recolha
  marca text not null,
  modelo text not null,
  texto text not null,                       -- marca e modelo sem acentos, em minúsculas: é aqui que se pesquisa
  anuncios int not null,
  primary key (marca, modelo)
);
create table if not exists pesquisa_sem_resultado (  -- só texto e data, sem dados pessoais
  texto text not null,
  data date not null,
  vezes int not null default 1,
  primary key (texto, data)
);

-- Bancos criados antes de existir a versão: "create table if not exists" não acrescenta colunas.
alter table anuncio add column if not exists versao text;
alter table recolha add column if not exists versao text;

-- Contas. Os concelhos vêm de db/concelhos.csv (CAOP2025, Direção-Geral do Território).
create table if not exists concelho (
  codigo text primary key,                   -- código oficial de 4 algarismos (DTMN)
  nome text not null,
  distrito text not null,                    -- distrito no continente, ilha nas regiões autónomas
  latitude double precision not null,        -- centro geométrico, para distâncias aproximadas
  longitude double precision not null
);
create table if not exists conta (
  id uuid primary key default gen_random_uuid(),
  email text unique not null check (email = lower(email)),
  nome text not null,
  tipo text not null default 'particular' check (tipo in ('particular', 'lojista')),
  rua text not null,
  codigo_postal text not null,
  localidade text not null,
  concelho_codigo text not null references concelho,
  nome_stand text,
  nif text,
  lojista_verificado_em timestamptz,         -- vazio: o NIF é válido, mas ninguém confirmou que é do dono da conta
  termos_versao text not null,
  termos_aceites_em timestamptz not null,
  criada_em timestamptz not null default now(),
  check (tipo = 'particular' or (nome_stand is not null and nif is not null))
);
create index if not exists conta_concelho on conta (concelho_codigo);
create unique index if not exists conta_nif on conta (nif) where nif is not null;
create table if not exists entrada (         -- pedidos de código; a conta só nasce quando o código é confirmado
  id uuid primary key default gen_random_uuid(),
  email text not null,
  codigo_hash text not null,
  dados jsonb,                               -- registo por confirmar, apagado quando o código é usado ou expira
  tentativas int not null default 0,
  minuto bigint not null,                    -- impede dois pedidos simultâneos para o mesmo email
  criada_em timestamptz not null default now(),
  expira_em timestamptz not null,
  usada_em timestamptz,
  unique (email, minuto)
);
create index if not exists entrada_criada on entrada (criada_em);
create table if not exists pausa (           -- códigos errados por email, somando todos os pedidos de código
  email text primary key,
  falhas timestamptz[] not null,             -- as da última hora, da mais antiga para a mais nova
  ate timestamptz                            -- até quando o login está parado
);
create table if not exists recuperacao (     -- só para o limite de pedidos; o que a pessoa escreveu segue por email e não fica aqui
  id uuid primary key default gen_random_uuid(),
  email text not null,
  minuto bigint not null,                    -- impede dois pedidos simultâneos para o mesmo email
  criada_em timestamptz not null default now(),
  unique (email, minuto)
);
create table if not exists sessao (
  token_hash text primary key,
  conta_id uuid not null references conta on delete cascade,
  criada_em timestamptz not null default now(),
  expira_em timestamptz not null
);
create index if not exists sessao_conta on sessao (conta_id);
create table if not exists consulta (        -- histórico de quem tem conta; apagado com ela
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references conta on delete cascade,
  pedido jsonb not null,                     -- o que a pessoa escreveu
  resultado jsonb not null,                  -- o que o site respondeu nesse dia
  feita_em timestamptz not null default now()
);
-- O que torna uma consulta igual a outra: repetir no mesmo dia atualiza a linha. Na calculadora é só o carro (ver consulta.model.ts).
-- O resultado inteiro, como se viu nesse dia: preços, gráficos e carros. A null nas consultas de antes de existir.
alter table consulta add column if not exists visto jsonb;
alter table consulta add column if not exists partilhada_em timestamptz;   -- a primeira vez que se criou um link
alter table consulta add column if not exists chave text;
update consulta set chave = md5(pedido::text) where chave is null;
alter table consulta alter column chave set not null;
create unique index if not exists consulta_chave on consulta (conta_id, chave);
drop index if exists consulta_pedido;
create index if not exists consulta_conta on consulta (conta_id, feita_em desc);
-- O número que a pessoa vê, no ecrã e no PDF: "TA-7K4M-92QX". Ao acaso, para não se adivinhar o de outra, e sem 0, 1, I e O, que se confundem.
-- Os bytes 6 e 8 de um uuid v4 trazem a versão e a variante: ficam de fora.
create or replace function numero_consulta() returns text language sql volatile as $$
  select 'TA-' || string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', get_byte(b, i) % 32 + 1, 1) || case when n = 4 then '-' else '' end, '' order by n)
  from (select uuid_send(gen_random_uuid()) b) x, unnest(array[0, 1, 2, 3, 4, 5, 9, 10]) with ordinality t(i, n)
$$;
alter table consulta add column if not exists numero text not null default numero_consulta();
create unique index if not exists consulta_numero on consulta (numero);
alter table consulta add column if not exists nome text;                  -- o que a pessoa lhe deu; nunca sai no PDF nem no link
alter table consulta add column if not exists cancelada_em timestamptz;   -- não abre para ninguém, mas pode ser reativada
-- O que um particular pretende. Não faz parte do pedido: mudá-lo não cria outra consulta.
alter table consulta add column if not exists intencao text;
alter table consulta add column if not exists prazo text;
alter table consulta drop constraint if exists consulta_interesse;
alter table consulta add constraint consulta_interesse check (case when intencao is null or intencao = 'valor' then prazo is null else intencao = 'negocio' and prazo is not null and prazo in ('imediato', '1-mes', '3-meses', 'sem-data') end);
-- O que alguém sem sessão preencheu, à espera de criar conta ou de entrar. Só abre com o segredo que ficou no browser dessa pessoa.
create table if not exists consulta_pendente (
  token_hash text primary key,
  pedido jsonb not null,
  criada_em timestamptz not null default now()
);
create index if not exists consulta_pendente_criada on consulta_pendente (criada_em);

-- Região. "Distrito" é um dos 18 do continente, "Madeira" ou "Açores": é o detalhe que os anúncios trazem.
alter table anuncio add column if not exists distrito text;
alter table recolha add column if not exists distrito text;
alter table concelho add column if not exists zona text;   -- o mesmo vocabulário de anuncio.distrito

-- Respostas da GEO API PT, para não repetir pedidos. Só moradas públicas: nada de quem as procurou.
create table if not exists codigo_postal (
  codigo text primary key,
  localidade text not null,
  concelho_codigo text not null references concelho,
  ruas text[] not null,
  criado_em timestamptz not null default now()
);
-- Onde fica: o centro do código ou, se a fonte não o tiver, o dos 4 primeiros dígitos, e as portas que se conhecem. Vazio em "local_em": ainda não se perguntou.
alter table codigo_postal add column if not exists latitude double precision;
alter table codigo_postal add column if not exists longitude double precision;
alter table codigo_postal add column if not exists centro_de text;
alter table codigo_postal drop constraint if exists codigo_postal_centro;
alter table codigo_postal add constraint codigo_postal_centro check (centro_de in ('postal', 'zona'));
alter table codigo_postal add column if not exists portas jsonb not null default '[]';
alter table codigo_postal add column if not exists local_em timestamptz;

-- "320d", dentro da Série 3. É lida do título (ver config/versoes.ts); os anúncios já gravados acertam-se em "npm run bd".
alter table anuncio add column if not exists variante text;
alter table recolha add column if not exists variante text;

-- Links partilhados por quem tem conta. Só o dono e o hash do código: o resultado fica no servidor do site.
-- Sem a linha, o link deixa de abrir. É assim que se revoga, e que todos acabam quando a conta é apagada.
create table if not exists partilha (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references conta on delete cascade,
  codigo_hash text unique not null,
  titulo text not null,
  criada_em timestamptz not null default now(),
  expira_em timestamptz not null
);
create index if not exists partilha_conta on partilha (conta_id, criada_em desc);
-- De que consulta é o link. A null nos de antes de existir e nos resultados que não são de uma consulta guardada.
alter table partilha add column if not exists consulta_id uuid references consulta on delete cascade;
create index if not exists partilha_consulta on partilha (consulta_id) where consulta_id is not null;

-- Loja: a equipa de um lojista. O nome e o NIF ficam na conta do dono.
create table if not exists loja (
  id uuid primary key default gen_random_uuid(),
  dono_id uuid unique not null references conta on delete cascade,
  criada_em timestamptz not null default now()
);
-- Só se entra com um código do email: estas colunas eram da palavra-passe, que saiu.
alter table conta drop column if exists senha_hash;
alter table sessao drop column if exists por_codigo;
alter table conta add column if not exists loja_id uuid references loja on delete set null;
alter table conta add column if not exists suspensa_em timestamptz;   -- o lojista tirou o acesso; os dados ficam
alter table conta drop constraint if exists conta_tipo_check;
alter table conta add constraint conta_tipo_check check (tipo in ('particular', 'lojista', 'gerente', 'vendedor'));
alter table conta drop constraint if exists conta_check;
alter table conta drop constraint if exists conta_funcao;
alter table conta add constraint conta_funcao check (case tipo
  when 'lojista' then nome_stand is not null and nif is not null and suspensa_em is null
  when 'gerente' then loja_id is not null and nome_stand is null and nif is null
  when 'vendedor' then loja_id is not null and nome_stand is null and nif is null
  else loja_id is null and suspensa_em is null end);
create index if not exists conta_loja on conta (loja_id) where loja_id is not null;
insert into loja (dono_id) select id from conta where tipo = 'lojista' on conflict (dono_id) do nothing;
update conta c set loja_id = l.id from loja l where l.dono_id = c.id and c.loja_id is distinct from l.id;

create table if not exists convite (         -- para uma pessoa sem conta entrar numa loja
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references loja on delete cascade,
  email text not null check (email = lower(email)),
  token_hash text unique not null,           -- o token só existe no email
  envios int not null default 1,
  criado_em timestamptz not null default now(),
  enviado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  usado_em timestamptz,
  cancelado_em timestamptz
);
create unique index if not exists convite_aberto on convite (loja_id, email) where usado_em is null and cancelado_em is null;
alter table convite add column if not exists funcao text not null default 'vendedor';
alter table convite drop constraint if exists convite_funcao;
alter table convite add constraint convite_funcao check (funcao in ('vendedor', 'gerente'));
alter table convite add column if not exists convidado_por uuid references conta on delete set null;   -- a null, foi o dono

-- A loja em que a consulta foi feita. A null, é só de quem a fez.
alter table consulta add column if not exists loja_id uuid references loja on delete set null;
create index if not exists consulta_loja on consulta (loja_id, feita_em desc) where loja_id is not null;

-- Chat interno de uma loja. Acaba com ela.
create table if not exists conversa (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references loja on delete cascade,
  tipo text not null check (tipo in ('geral', 'grupo', 'direta')),
  nome text,                                 -- só nos grupos
  par text,                                  -- só nas conversas a dois: os dois ids por ordem, para não haver duas iguais
  criada_em timestamptz not null default now(),
  check ((tipo = 'grupo') = (nome is not null)), check ((tipo = 'direta') = (par is not null))
);
create unique index if not exists conversa_geral on conversa (loja_id) where tipo = 'geral';
create unique index if not exists conversa_par on conversa (loja_id, par) where par is not null;
create table if not exists mensagem (
  id bigint generated always as identity primary key,
  conversa_id uuid not null references conversa on delete cascade,
  autor_id uuid references conta on delete set null,
  chave uuid not null,                       -- escolhida pelo navegador: repetir um envio que falhou não cria outra mensagem
  texto text not null default '',
  consulta_id uuid references consulta on delete set null,
  consulta jsonb,                            -- o resumo da consulta partilhada, que fica mesmo que ela seja apagada
  criada_em timestamptz not null default now(),
  apagada_em timestamptz,
  unique (autor_id, chave)
);
-- Falso: quem recebeu só pode ver o preço do mercado, sem as contas do lucro.
alter table mensagem add column if not exists com_contas boolean not null default true;
-- Só se confere no fim: ao apagar uma conta, a consulta e a conversa saem ao mesmo tempo, e a mensagem ainda aponta para a conversa.
alter table mensagem alter constraint mensagem_conversa_id_fkey deferrable initially deferred;
create index if not exists mensagem_conversa on mensagem (conversa_id, id desc);
create index if not exists mensagem_consulta on mensagem (consulta_id) where consulta_id is not null;
create table if not exists participante (
  conversa_id uuid not null references conversa on delete cascade,
  conta_id uuid not null references conta on delete cascade,
  desde bigint not null default 0,           -- só vê as mensagens depois desta
  lida bigint not null default 0,
  saiu_em timestamptz,
  primary key (conversa_id, conta_id)
);
create index if not exists participante_conta on participante (conta_id);
create table if not exists anexo (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references loja on delete cascade,
  autor_id uuid references conta on delete set null,
  mensagem_id bigint unique references mensagem on delete cascade,   -- a null: enviado, mas ainda sem mensagem
  tipo text not null check (tipo in ('imagem', 'audio', 'video', 'documento')),
  nome text not null,
  mime text not null,
  bytes bigint not null,
  criado_em timestamptz not null default now()
);
create index if not exists anexo_loja on anexo (loja_id);

-- Listas: a página, os filtros, as contagens e a pesquisa fazem-se aqui, e não com todas as consultas no navegador.
-- Por onde se fez: comprar, vender, comparar, calculadora ou anuncio.
alter table consulta add column if not exists tipo_lista text generated always as (case coalesce(pedido->>'tipo', 'avaliacao')
  when 'comparacao' then 'comparar' when 'calculadora' then 'calculadora' when 'anuncio' then 'anuncio' else coalesce(pedido->'entrada'->>'operacao', 'comprar') end) stored;
-- Bancos de antes de se avaliar um anúncio: muda-se só a regra, uma vez.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = current_schema() and table_name = 'consulta' and column_name = 'tipo_lista' and generation_expression not like '%anuncio%') then
    alter table consulta alter column tipo_lista set expression as (case coalesce(pedido->>'tipo', 'avaliacao')
      when 'comparacao' then 'comparar' when 'calculadora' then 'calculadora' when 'anuncio' then 'anuncio' else coalesce(pedido->'entrada'->>'operacao', 'comprar') end);
  end if;
end $$;
-- O que respondeu. Os códigos são os de CodigoPreco e CodigoVeredicto; sem preço para avaliar, fica "sem-avaliacao".
alter table consulta add column if not exists resposta text generated always as (case resultado->'veredicto'->>'codigo'
  when 'bom-preco' then 'boas' when 'preco-normal' then 'boas' when 'cabe-no-mercado' then 'boas' when 'compensa' then 'boas'
  when 'apertado' then 'medias' when 'so-se-baixar' then 'medias'
  when 'caro' then 'mas' when 'acima-do-limite' then 'mas' when 'dificil' then 'mas' else 'sem-avaliacao' end) stored;
create index if not exists consulta_ativas on consulta (conta_id, feita_em desc, id) where cancelada_em is null;
create index if not exists consulta_canceladas on consulta (conta_id, cancelada_em desc, id) where cancelada_em is not null;
drop index if exists consulta_conta;

-- Só palavras sem acentos, com um espaço de cada lado: " renault clio 2018 | compra 80000 ". Antes da barra fica o que dá nome à consulta.
alter table consulta add column if not exists procura text;
-- Para os filtros avançados. Escritos pelo trigger, como "procura": assim cada filtro lê uma coluna, e não o JSON inteiro.
alter table consulta add column if not exists nomes text;       -- o nome que a pessoa lhe deu e o número
alter table consulta add column if not exists carros text;      -- marca e modelo de todos os carros
alter table consulta add column if not exists anos int[];       -- numa comparação pode haver vários
alter table consulta add column if not exists km numeric;       -- a null nas comparações
alter table consulta add column if not exists preco numeric;    -- o que a pessoa indicou: o que lhe pedem, o que pagou ou o que tinha em mente
alter table consulta add column if not exists km_ate numeric;      -- igual a km, ou o fim do intervalo
alter table consulta add column if not exists preco_ate numeric;   -- igual a preco, ou o fim do intervalo
alter table consulta add column if not exists valor numeric;    -- o que a lista mostra: o das contas, o do mercado ou, na comparação, o mais baixo
create or replace function so_palavras(t text) returns text language sql stable as $$ select trim(regexp_replace(lower(unaccent(coalesce(t, ''))), '[^a-z0-9]+', ' ', 'g')) $$;
create or replace function escrever_procura() returns trigger language plpgsql as $$
declare carros jsonb := coalesce(new.pedido->'modelos', jsonb_build_array(new.pedido->'entrada')); e jsonb := new.pedido->'entrada';
begin
  new.nomes := ' ' || so_palavras(concat_ws(' ', new.nome, new.numero, replace(new.numero, '-', ''), replace(substr(new.numero, 4), '-', ''))) || ' ';
  new.carros := ' ' || so_palavras((select string_agg(concat_ws(' ', c->>'marca', c->>'modelo'), ' ') from jsonb_array_elements(carros) c)) || ' ';
  -- Um lado em aberto vai até ao limite que se aceita.
  new.anos := coalesce((select array_agg(a) from jsonb_array_elements(carros) c, generate_series(coalesce(c->>'ano', c->>'anoMin', '1950')::int, coalesce(c->>'ano', c->>'anoMax', '2039')::int) a
    where coalesce(c->>'ano', c->>'anoMin', c->>'anoMax') is not null), '{}');
  new.km := coalesce(e->>'km', e->>'kmMin', case when e->>'kmMax' is not null then '0' end)::numeric;
  new.km_ate := coalesce(e->>'km', e->>'kmMax', case when e->>'kmMin' is not null then '2000000' end)::numeric;
  if jsonb_typeof(new.pedido->'contas') = 'object' then
    new.preco := (new.pedido->'contas'->>'preco')::numeric; new.preco_ate := new.preco;
  else
    new.preco := coalesce(e->>'preco', e->>'precoMin', case when e->>'precoMax' is not null then '0' end)::numeric;
    new.preco_ate := coalesce(e->>'preco', e->>'precoMax', case when e->>'precoMin' is not null then '5000000' end)::numeric;
  end if;
  new.valor := case when new.pedido->>'tipo' = 'comparacao' then (select min((r->>'mediana')::numeric) from jsonb_array_elements(coalesce(new.resultado->'resultados', '[]')) r)
    else coalesce(case when jsonb_typeof(new.pedido->'contas') = 'object' then (new.resultado->>'valor')::numeric end, (new.resultado->>'mercado')::numeric) end;
  new.procura := ' ' || so_palavras(concat_ws(' ', new.nome, (select string_agg(concat_ws(' ', c->>'marca', c->>'modelo', case when jsonb_typeof(c->'modelo') = 'null' then 'todos os modelos' end, c->>'ano', c->>'anoMin', c->>'anoMax'), ' ') from jsonb_array_elements(carros) c))) || ' | '
    || so_palavras(concat_ws(' ', new.numero, replace(new.numero, '-', ''), replace(substr(new.numero, 4), '-', ''),
      case when new.pedido->>'tipo' = 'comparacao' then 'comparar comparacao' when new.pedido->>'tipo' = 'calculadora' then 'calculadora contas' when new.pedido->>'tipo' = 'anuncio' then 'avaliar anuncio' when new.pedido->'entrada'->>'operacao' = 'vender' then 'vender venda' else 'comprar compra' end,
      (select string_agg(concat_ws(' ', c->>'km', c->>'kmMin', c->>'kmMax', c->>'combustivel', c->>'caixa', c->>'preco', c->>'precoMin', c->>'precoMax'), ' ') from jsonb_array_elements(carros) c),
      new.pedido->'contas'->>'preco', new.resultado->>'valor', new.resultado->>'mercado', new.resultado->'veredicto'->>'mensagem',
      (select string_agg(r->>'mediana', ' ') from jsonb_array_elements(coalesce(new.resultado->'resultados', '[]')) r))) || ' ';
  return new;
end $$;
drop trigger if exists consulta_procura on consulta;
create trigger consulta_procura before insert or update of pedido, resultado, nome, numero on consulta for each row execute function escrever_procura();
update consulta set nome = nome where procura is null or carros is null or (km is not null and km_ate is null) or (preco is not null and preco_ate is null);

-- O mesmo carro em vários sites conta uma vez: a do anúncio mais antigo. Marca-se no fim de cada recolha (marcarRepetidos), para os pedidos não terem de os comparar.
alter table anuncio add column if not exists principal boolean not null default true;         -- entre todos os anúncios desse carro
alter table anuncio add column if not exists principal_estado boolean not null default true;  -- entre os que estão no mesmo estado
create index if not exists anuncio_ativos on anuncio (lower(marca), modelo, ano) include (km, preco_atual, preco_inicial, variante, versao, combustivel, caixa) where estado = 'ativo' and principal_estado;

-- PDF enviados por email, para o limite por hora valer em todos os servidores. Apagados ao fim de um dia.
create table if not exists envio (
  conta_id uuid not null references conta on delete cascade,
  feito_em timestamptz not null default now()
);
create index if not exists envio_conta on envio (conta_id, feito_em desc);

-- O que se mostra no sino. Os nomes não ficam cá: leem-se da conta, e um aviso sobre uma pessoa sai com ela. Apagados ao fim de 90 dias.
create table if not exists notificacao (
  id bigint generated always as identity primary key,
  conta_id uuid not null references conta on delete cascade,
  loja_id uuid references loja on delete cascade,      -- os avisos de uma loja acabam com ela
  sobre_id uuid references conta on delete cascade,    -- a pessoa de quem se fala
  tipo text not null,
  dados jsonb not null default '{}',
  criada_em timestamptz not null default now(),
  lida_em timestamptz
);
alter table notificacao drop constraint if exists notificacao_tipo;
alter table notificacao add constraint notificacao_tipo check (tipo in ('convite-aceite', 'funcao', 'avaliacao-pedida', 'avaliacao-decidida', 'alteracoes-aceites', 'garagem-valor', 'garagem-parado', 'stock-estado', 'pedido-cliente', 'mercado-aviso', 'resumo-semanal', 'mensagem', 'processo-mudou', 'solicitacao-nova', 'solicitacao-pergunta', 'solicitacao-fase', 'pedido-atribuido', 'pedido-encerrado', 'pedido-resposta', 'solicitacao-enviada', 'garagem-tendencia', 'garagem-lembrete'));
create index if not exists notificacao_conta on notificacao (conta_id, id desc);
create index if not exists notificacao_sobre on notificacao (sobre_id) where sobre_id is not null;
create index if not exists notificacao_loja on notificacao (loja_id) where loja_id is not null;

-- O percurso de uma consulta dentro da loja: avaliação do gerente, proposta e negócio. Sem linha, ainda é só uma consulta. O resultado da pesquisa não muda.
create table if not exists processo (
  consulta_id uuid primary key references consulta on delete cascade,
  loja_id uuid not null references loja on delete cascade,
  estado text not null check (estado in ('avaliacao', 'alteracoes', 'aprovada', 'proposta', 'feito', 'perdido', 'recusada')),
  contas jsonb,                              -- as corrigidas; a null, valem as da consulta
  valor numeric check (valor > 0),           -- o máximo a pagar ou o preço a anunciar, depois de corrigido ou aprovado
  veredicto jsonb,
  aprovada_em timestamptz,                   -- a null, seguiu sem avaliação do gerente
  preco_final numeric check (preco_final > 0),
  motivo text check (motivo in ('preco', 'desistiu', 'outro-lado', 'estado-carro', 'financiamento', 'sem-resposta', 'outro')),
  versao int not null default 1,             -- sobe a cada mudança: quem decidir sobre uma versão antiga é avisado
  criado_em timestamptz not null default now(),
  mudou_em timestamptz not null default now(),
  check ((estado = 'feito') = (preco_final is not null)),
  check ((estado = 'perdido') = (motivo is not null))
);
create index if not exists processo_loja on processo (loja_id, estado, mudou_em desc);
create table if not exists processo_evento (
  id bigint generated always as identity primary key,
  consulta_id uuid not null references processo on delete cascade,
  conta_id uuid references conta on delete set null,
  acao text not null,
  mensagem text,
  dados jsonb not null default '{}',         -- os valores antes e depois, o preço final ou o motivo
  criado_em timestamptz not null default now()
);
create index if not exists processo_evento_consulta on processo_evento (consulta_id, id);
-- Até quanto a pessoa compra sem se sugerir uma avaliação. Avisa, não impede. A null, não há limite.
alter table conta add column if not exists limite_compra numeric check (limite_compra > 0);

-- As colunas do quadro, como a loja as quer. Sem linhas, valem as seis de origem. Uma de origem que sai fica guardada, para poder voltar.
create table if not exists quadro_coluna (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references loja on delete cascade,
  chave text check (chave in ('consultas', 'avaliacao', 'alteracoes', 'aprovadas', 'proposta', 'concluidas')),  -- a null, foi criada pela loja
  nome text not null check (length(nome) between 1 and 30),
  ordem int not null,
  ativa boolean not null default true,
  unique (loja_id, chave)
);
alter table loja add column if not exists quadro_versao int not null default 0;  -- sobe a cada mudança das colunas
alter table processo add column if not exists coluna_id uuid references quadro_coluna;
create index if not exists processo_coluna on processo (coluna_id) where coluna_id is not null;
alter table processo drop constraint if exists processo_estado_check;
alter table processo add constraint processo_estado_check check (estado in ('consulta', 'propria', 'avaliacao', 'alteracoes', 'aprovada', 'proposta', 'feito', 'perdido', 'recusada'));
alter table processo drop constraint if exists processo_coluna_propria;
alter table processo add constraint processo_coluna_propria check ((estado = 'propria') = (coluna_id is not null));

-- O preço a apresentar ao cliente. "valor" é o extremo de cima do que foi aprovado; "minimo", o de baixo.
alter table processo add column if not exists posicao jsonb;    -- o que quem fez a consulta quer apresentar: { de, ate }
alter table processo add column if not exists pedido jsonb;     -- os pontos que o gerente pediu para alterar, enquanto esperam resposta
alter table processo add column if not exists minimo numeric;
alter table processo drop constraint if exists processo_minimo;
alter table processo add constraint processo_minimo check (minimo is null or (minimo > 0 and valor is not null and minimo < valor));

-- As propostas que uma loja envia a um cliente. Ficam no banco, e não em ficheiros, para o link abrir em qualquer servidor. O preço máximo, o lucro e o número da consulta nunca saem daqui.
create table if not exists proposta (
  id uuid primary key default gen_random_uuid(),
  consulta_id uuid not null references consulta on delete cascade,
  codigo text not null unique,               -- longo e ao acaso: quem o tem abre a proposta. Fica à vista porque o link se volta a copiar e segue por email
  operacao text not null check (operacao in ('comprar', 'vender')),   -- do lado da loja
  carro jsonb not null,                      -- o que o cliente vê do carro, tal como estava nesse dia
  preco numeric not null check (preco > 0),
  cliente text not null,
  cliente_email text,                        -- apagado 90 dias depois do fim da validade
  mensagem text,
  valida_ate date not null,
  criada_em timestamptz not null default now(),
  enviada_em timestamptz,                    -- quando seguiu por email
  desativada_em timestamptz
);
create index if not exists proposta_consulta on proposta (consulta_id, criada_em desc);
alter table proposta add column if not exists preco_de numeric;   -- só num intervalo: vai deste valor até "preco"
alter table proposta drop constraint if exists proposta_preco_de;
alter table proposta add constraint proposta_preco_de check (preco_de is null or (preco_de > 0 and preco_de < preco));

-- Minha Garagem: os carros de uma pessoa ou de uma loja, para seguir quanto valem. Ou é de uma, ou é da outra. Sem matrículas nem fotografias.
create table if not exists viatura (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid references conta on delete cascade,
  loja_id uuid references loja on delete cascade,
  consulta_id uuid references consulta on delete set null,   -- de onde veio, se veio de uma consulta
  referencia text,                           -- a do stand, para carregar o ficheiro outra vez sem repetir carros
  nome text check (length(nome) between 1 and 60),
  marca text not null, modelo text not null, ano int not null, km int, combustivel text, caixa text,
  aviso text check (aviso in ('semanal', 'mensal', 'trimestral')),   -- de quanto em quanto tempo se diz o valor; a null, nunca
  proximo_aviso date,
  avisado numeric,                           -- o valor que se disse no último aviso, para dizer quanto mudou
  criada_em timestamptz not null default now(),
  -- Só da loja:
  entrada_em date,
  preco_compra numeric check (preco_compra > 0),
  despesas numeric check (despesas >= 0),    -- a null, o stand não sabe: não entram nas contas
  objetivo numeric check (objetivo >= 0),    -- o lucro pretendido
  objetivo_em text not null default 'euros' check (objetivo_em in ('euros', 'percentagem', 'percentagem-venda')),
  iva boolean not null default true,
  custo_dia numeric check (custo_dia >= 0),
  anunciado numeric check (anunciado > 0),   -- a quanto o stand o anuncia hoje
  marco int not null default 0,              -- o último dos 30, 60 e 90 dias que já se avisou
  constraint viatura_dono check ((conta_id is null) <> (loja_id is null)),
  constraint viatura_loja check (loja_id is null or entrada_em is not null)
);
-- Antes, o que não se sabia ficava a zero.
alter table viatura alter column despesas drop not null, alter column despesas drop default, alter column custo_dia drop not null, alter column custo_dia drop default;
-- Quem não sabe o ano certo indica um intervalo, com um lado ou com os dois.
alter table viatura alter column ano drop not null, add column if not exists ano_min int, add column if not exists ano_max int;
alter table viatura drop constraint if exists viatura_ano;
alter table viatura add constraint viatura_ano check ((ano is null) = (coalesce(ano_min, ano_max) is not null) and (ano_min is null or ano_max is null or ano_min <= ano_max));
create index if not exists viatura_conta on viatura (conta_id) where conta_id is not null;
create index if not exists viatura_da_loja on viatura (loja_id) where loja_id is not null;
create unique index if not exists viatura_referencia on viatura (loja_id, referencia) where referencia is not null;
create unique index if not exists viatura_consulta on viatura (consulta_id, coalesce(loja_id, conta_id)) where consulta_id is not null;
-- Avisar quando o preço de mercado ou o número de anúncios mudam muito. "tendencia_desde" é o dia a partir do qual se compara: o do último aviso, ou o da última vez que se mudou o carro.
alter table viatura add column if not exists tendencia boolean not null default false, add column if not exists tendencia_desde date;
-- Os lembretes do IUC, da inspeção e do seguro. Só há linha se a pessoa escolheu algum. Guarda-se a data da matrícula, nunca o número. "avisados" tem o último aviso de cada um: {"iuc": "2027-10-31:30"}.
create table if not exists viatura_lembrete (
  viatura_id uuid primary key references viatura on delete cascade,
  iuc text check (iuc in ('ate-100', 'ate-500', 'mais-500', 'nao-sei')),
  matricula date,
  inspecao date,                             -- a da próxima, se a pessoa a corrigiu
  seguro date,
  avisados jsonb not null default '{}',
  constraint viatura_lembrete_algum check (coalesce(iuc, matricula::text, inspecao::text, seguro::text) is not null)
);
-- O preço de mercado de cada carro, dia a dia. A null: nesse dia não havia carros suficientes para dar um preço.
create table if not exists viatura_valor (
  viatura_id uuid not null references viatura on delete cascade,
  dia date not null,
  mercado numeric check (mercado > 0),
  anuncios int not null,
  primary key (viatura_id, dia)
);

-- Os ficheiros com o stock que uma loja envia. O ficheiro segue por email para quem o trata e nunca fica aqui.
create table if not exists stock_envio (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references loja on delete cascade,
  conta_id uuid references conta on delete set null,
  nome text not null,
  tamanho int not null,
  estado text not null default 'recebido' check (estado in ('recebido', 'tratamento', 'concluido')),
  criado_em timestamptz not null default now(),
  mudou_em timestamptz not null default now()
);
create index if not exists stock_envio_loja on stock_envio (loja_id, criado_em desc);

-- Se um particular quer poder pedir propostas a stands. "sempre" é de quando os pedidos seguiam sozinhos, e hoje vale "perguntar".
alter table conta add column if not exists partilha_stands text not null default 'perguntar';
alter table conta add column if not exists partilha_stands_em timestamptz;   -- quando escolheu
alter table conta drop constraint if exists conta_partilha_stands;
alter table conta add constraint conta_partilha_stands check (partilha_stands in ('perguntar', 'sempre', 'nunca'));
create table if not exists pedido_stand (     -- a que loja seguiu o contacto de um particular. O que seguiu está no aviso da loja, não aqui
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references conta on delete cascade,
  loja_id uuid not null references loja on delete cascade,
  consulta_id uuid references consulta on delete set null,
  marca text not null, modelo text not null,
  sozinho boolean not null default false,    -- seguiu porque a pessoa escolheu "sempre"
  criado_em timestamptz not null default now()
);
create index if not exists pedido_stand_conta on pedido_stand (conta_id, criado_em desc);
create index if not exists pedido_stand_loja on pedido_stand (loja_id);

-- Pedidos de propostas de um particular aos stands. Tomam o lugar de pedido_stand, que fica só com o que já lá estava.
create table if not exists solicitacao (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references conta on delete cascade,
  consulta_id uuid not null references consulta on delete cascade,
  operacao text not null check (operacao in ('comprar', 'vender')),   -- o que a pessoa quer fazer
  carro jsonb not null,                      -- só o carro, sem preços nem contas
  zonas text[],                              -- os distritos que escolheu. Vazio: Portugal inteiro
  concelho_codigo text not null references concelho,   -- o da pessoa, no dia do pedido
  estado text not null default 'aberta' check (estado in ('aberta', 'pausada', 'encerrada')),
  criada_em timestamptz not null default now(),        -- é também quando autorizou o envio
  mudou_em timestamptz not null default now(),
  confirmada_em timestamptz not null default now(),    -- a última vez que mostrou interesse
  perguntada_em timestamptz                            -- quando se perguntou se ainda o tem
);
create index if not exists solicitacao_conta on solicitacao (conta_id, criada_em desc);
create index if not exists solicitacao_abertas on solicitacao (concelho_codigo) where estado = 'aberta';
create unique index if not exists solicitacao_consulta on solicitacao (consulta_id) where estado <> 'encerrada';
-- Onde fica a morada da pessoa, no dia do pedido. "precisao" vazia: pedido de antes de se autorizar o local e o primeiro nome. Os stands só veem o concelho.
alter table solicitacao add column if not exists latitude double precision;
alter table solicitacao add column if not exists longitude double precision;
alter table solicitacao add column if not exists precisao text;
alter table solicitacao drop constraint if exists solicitacao_local;
alter table solicitacao add constraint solicitacao_local check (case when precisao is null or precisao = 'concelho' then latitude is null and longitude is null else precisao in ('porta', 'rua', 'postal', 'zona') and latitude is not null and longitude is not null end);
-- A que lojas chegou cada pedido. Sem linha aqui, a loja não o vê.
create table if not exists atendimento (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null references solicitacao on delete cascade,
  loja_id uuid not null references loja on delete cascade,
  estado text not null default 'enviada',
  criado_em timestamptz not null default now(),
  mudou_em timestamptz not null default now(),
  unique (solicitacao_id, loja_id)
);
alter table atendimento drop constraint if exists atendimento_estado;
alter table atendimento add constraint atendimento_estado check (estado in ('enviada', 'ignorada', 'aceite', 'avaliar', 'preparar', 'proposta', 'conversa', 'confirmar', 'feito', 'recusada', 'desistiu'));   -- ignorada: a loja escolheu não atender. A pessoa não é avisada
alter table atendimento add column if not exists responsavel_id uuid references conta on delete set null;   -- quem trata do pedido na loja
alter table atendimento add column if not exists consulta_id uuid references consulta on delete set null;    -- a consulta que a loja fez para responder
create unique index if not exists atendimento_consulta on atendimento (consulta_id) where consulta_id is not null;
create index if not exists atendimento_responsavel on atendimento (responsavel_id) where responsavel_id is not null;
create index if not exists atendimento_loja on atendimento (loja_id, criado_em desc);
-- Uma simulação: a loja fê-la para este pedido, mas ainda não respondeu com ela. Fica vazia quando passa a ser a resposta (ver atendimento.consulta_id).
alter table consulta add column if not exists atendimento_id uuid references atendimento on delete set null;
create index if not exists consulta_atendimento on consulta (atendimento_id) where atendimento_id is not null;
-- Os distritos de que uma loja quer receber pedidos. Sem nenhum, é o da morada do stand.
create table if not exists loja_distrito (
  loja_id uuid not null references loja on delete cascade,
  zona text not null,
  primary key (loja_id, zona)
);
alter table conta add column if not exists emails_pedidos boolean not null default true;

-- A conversa de um particular com o stand que lhe enviou uma proposta. É uma por pedido e loja, e acaba com o pedido.
alter table conversa add column if not exists atendimento_id uuid unique references atendimento on delete cascade;
alter table conversa drop constraint if exists conversa_tipo_check;
alter table conversa add constraint conversa_tipo_check check (tipo in ('geral', 'grupo', 'direta', 'cliente'));
alter table conversa drop constraint if exists conversa_cliente;
alter table conversa add constraint conversa_cliente check ((tipo = 'cliente') = (atendimento_id is not null));
alter table mensagem add column if not exists proposta_id uuid references proposta on delete set null;   -- uma proposta que o stand enviou nesta conversa
create index if not exists mensagem_proposta on mensagem (proposta_id) where proposta_id is not null;

-- Mercado da zona: as contas por modelo em cada distrito, no Continente e em Portugal inteiro, refeitas no fim de cada recolha.
create table if not exists mercado_zona (
  zona text not null, marca text not null, modelo text not null,
  dias int not null,                         -- a janela: 30 ou 90
  anuncios int not null, mediana int,        -- à venda hoje
  antes int,                                 -- o preço mediano no início da janela
  saidas int not null, dias_sair int,        -- saíram do mercado durante a janela. Não quer dizer vendidos
  parado int,                                -- há quantos dias, pelo menos, está à venda metade deles
  primary key (zona, dias, marca, modelo)
);
-- Avisar quando aparecem anúncios de um modelo numa zona. No máximo um por dia.
create table if not exists mercado_aviso (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references conta on delete cascade,
  zona text not null, marca text not null, modelo text,
  ano_min int, ano_max int, km_max int, preco_max int, combustivel text, caixa text,
  ultimo_anuncio bigint not null default 0,  -- os anúncios até este já se viram
  avisado_em date,
  criado_em timestamptz not null default now()
);
create index if not exists mercado_aviso_conta on mercado_aviso (conta_id);
-- A evolução do que cada aviso segue, dia a dia: o preço mediano e quantos anúncios havia. Só guarda o que alguém segue, e acaba com o aviso.
create table if not exists mercado_valor (
  aviso_id uuid not null references mercado_aviso on delete cascade,
  dia date not null,
  mediana int,                               -- a null, nesse dia havia poucos anúncios para dar um preço
  anuncios int not null,
  primary key (aviso_id, dia)
);
-- O resumo de segunda-feira, para quem gere uma loja.
alter table conta add column if not exists resumo_semanal boolean not null default true;
alter table conta add column if not exists resumo_em date;
