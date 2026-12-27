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
alter table conta add constraint conta_tipo_check check (tipo in ('particular', 'lojista', 'vendedor'));
alter table conta drop constraint if exists conta_check;
alter table conta drop constraint if exists conta_funcao;
alter table conta add constraint conta_funcao check (case tipo
  when 'lojista' then nome_stand is not null and nif is not null and suspensa_em is null
  when 'vendedor' then loja_id is not null and nome_stand is null and nif is null
  else loja_id is null and suspensa_em is null end);
create index if not exists conta_loja on conta (loja_id) where loja_id is not null;
insert into loja (dono_id) select id from conta where tipo = 'lojista' on conflict (dono_id) do nothing;
update conta c set loja_id = l.id from loja l where l.dono_id = c.id and c.loja_id is distinct from l.id;

create table if not exists convite (         -- para uma pessoa sem conta entrar numa loja como vendedor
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
