-- Fase 05: cadastros, custos e parametros financeiros.
-- Referencias: DATA_DICTIONARY.md, BUSINESS_RULES.md, REQUIREMENTS.md (REV-04 a REV-06).
--
-- Principios:
-- - RLS em todas as tabelas; somente Administrador e Gestor ativos leem e gravam.
--   O Vendedor nao le custos, despesas, margens nem parametros (RN-A03).
-- - Nada e apagado: sem politica nem permissao de DELETE.
-- - Custos sao historico imutavel. Parametros com vigencia nao mudam de valor:
--   um valor novo e um registro novo; o antigo so recebe o fim da vigencia.
-- - Vigencias do mesmo item nao se sobrepoem (restricao de exclusao, que vale
--   tambem para gravacoes simultaneas).
-- - Qualidade (RN-Q01, RN-Q02): status, origem, data de referencia e responsavel.
--   Valor vazio exige status pendente; status diferente de pendente exige valor.
-- - Toda alteracao vai para log_auditoria.

create extension if not exists btree_gist with schema extensions;

create type public.status_dado as enum ('confirmada', 'estimada', 'ficticia', 'pendente');

-- ---------------------------------------------------------------------------
-- Funcoes auxiliares
-- ---------------------------------------------------------------------------

-- Administrador ou Gestor com perfil ativo.
create or replace function private.e_gestor_ou_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.papel_atual()) in ('admin', 'gestor'), false)
$$;

revoke all on function private.e_gestor_ou_admin() from public;
grant execute on function private.e_gestor_ou_admin() to authenticated;

-- Historico imutavel: bloqueia UPDATE e DELETE.
create or replace function private.bloquear_alteracao_historico()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Registro historico nao pode ser alterado nem apagado. Registre um novo valor.'
    using errcode = 'P0001';
end;
$$;

-- Permite alterar somente as colunas passadas como argumento do gatilho
-- (alem das colunas de controle). Usado nas tabelas com vigencia: o valor
-- nao muda, so o fim da vigencia e as observacoes.
create or replace function private.permitir_somente_colunas()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  antigo jsonb := to_jsonb(old);
  novo jsonb := to_jsonb(new);
  coluna text;
begin
  for coluna in select jsonb_object_keys(novo) loop
    if coluna = any (tg_argv)
       or coluna in ('atualizado_em', 'atualizado_por', 'criado_em', 'criado_por') then
      continue;
    end if;
    if novo -> coluna is distinct from antigo -> coluna then
      raise exception 'O campo % nao pode ser alterado. Encerre a vigencia e registre um novo valor.', coluna
        using errcode = 'P0001';
    end if;
  end loop;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cadastros
-- ---------------------------------------------------------------------------

create table public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  nome text not null check (char_length(nome) between 2 and 120),
  contato text check (char_length(contato) <= 200),
  observacoes text check (char_length(observacoes) <= 500),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid
);
comment on table public.fornecedores is 'Fornecedores de baterias (dados ficticios no MVP).';

-- Categoria de devolucao da bateria usada (por tamanho), usada pelos produtos
-- e pelas regras de bateria usada (REV-06, H-04).
create table public.categorias_devolucao (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  nome text not null check (char_length(nome) between 2 and 80),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid
);
comment on table public.categorias_devolucao is 'Categorias (tamanhos) de bateria usada para o adicional sem devolucao.';

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  marca text not null check (char_length(marca) between 1 and 60),
  modelo text not null check (char_length(modelo) between 1 and 80),
  descricao text check (char_length(descricao) <= 300),
  categoria text not null check (categoria in ('automotiva', 'motocicleta', 'pesada', 'estacionaria')),
  capacidade_ah numeric(7, 1) not null check (capacidade_ah > 0),
  tecnologia text check (tecnologia in ('chumbo_acido', 'efb', 'agm', 'litio')),
  fornecedor_id uuid references public.fornecedores (id),
  categoria_devolucao_id uuid references public.categorias_devolucao (id),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid
);
comment on table public.produtos is 'Baterias vendidas. O preco de tabela fica em precos_tabela, com historico.';
create index produtos_fornecedor_idx on public.produtos (fornecedor_id);
create index produtos_categoria_devolucao_idx on public.produtos (categoria_devolucao_id);

-- ---------------------------------------------------------------------------
-- Custos: historico imutavel (RN-C01 a RN-C04)
-- O custo vigente em uma data e o registro mais recente com vigencia_inicio
-- ate aquela data. Correcao = novo registro apontando o corrigido (corrige_id).
-- ---------------------------------------------------------------------------

create table public.custos_aquisicao (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos (id),
  fornecedor_id uuid references public.fornecedores (id),
  vigencia_inicio date not null,
  custo_unitario numeric(14, 4) check (custo_unitario > 0),
  corrige_id uuid references public.custos_aquisicao (id),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint custos_aquisicao_qualidade check ((custo_unitario is null) = (status_dado = 'pendente'))
);
comment on table public.custos_aquisicao is 'Custo de aquisicao (compra) por produto. Historico imutavel.';
create index custos_aquisicao_produto_idx on public.custos_aquisicao (produto_id, vigencia_inicio desc);

create table public.custos_reposicao (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos (id),
  fornecedor_id uuid references public.fornecedores (id),
  vigencia_inicio date not null,
  custo_unitario numeric(14, 4) check (custo_unitario > 0),
  corrige_id uuid references public.custos_reposicao (id),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint custos_reposicao_qualidade check ((custo_unitario is null) = (status_dado = 'pendente'))
);
comment on table public.custos_reposicao is 'Custo de reposicao (cotacao de recompra). Historico imutavel, separado da aquisicao.';
create index custos_reposicao_produto_idx on public.custos_reposicao (produto_id, vigencia_inicio desc);

-- ---------------------------------------------------------------------------
-- Parametros com vigencia
-- ---------------------------------------------------------------------------

create table public.precos_tabela (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.produtos (id),
  preco numeric(14, 4) check (preco > 0),
  vigencia_inicio date not null,
  vigencia_fim date check (vigencia_fim >= vigencia_inicio),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint precos_tabela_qualidade check ((preco is null) = (status_dado = 'pendente')),
  constraint precos_tabela_sem_sobreposicao exclude using gist (
    produto_id with =, daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  )
);
comment on table public.precos_tabela is 'Preco de tabela por produto (pressupoe devolucao da bateria usada), com vigencia.';

create table public.tributos_venda (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 80),
  taxa numeric(9, 6) check (taxa >= 0 and taxa < 1),
  vigencia_inicio date not null,
  vigencia_fim date check (vigencia_fim >= vigencia_inicio),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint tributos_venda_qualidade check ((taxa is null) = (status_dado = 'pendente')),
  constraint tributos_venda_sem_sobreposicao exclude using gist (
    nome with =, daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  )
);
comment on table public.tributos_venda is 'Tributos sobre a venda (T), % do preco. Regime tributario nao presumido: valores ficticios.';

create table public.despesas_variaveis (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 80),
  taxa numeric(9, 6) check (taxa >= 0 and taxa < 1),
  vigencia_inicio date not null,
  vigencia_fim date check (vigencia_fim >= vigencia_inicio),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint despesas_variaveis_qualidade check ((taxa is null) = (status_dado = 'pendente')),
  constraint despesas_variaveis_sem_sobreposicao exclude using gist (
    nome with =, daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  )
);
comment on table public.despesas_variaveis is 'Despesas variaveis percentuais (V). Despesas em reais por unidade ficam fora do MVP.';

create table public.condicoes_pagamento (
  id uuid primary key default gen_random_uuid(),
  codigo text not null check (codigo ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  nome text not null check (char_length(nome) between 2 and 80),
  modalidade text not null check (modalidade in ('dinheiro', 'pix', 'debito', 'credito_vista', 'credito_parcelado')),
  parcelas integer not null default 1 check (parcelas between 1 and 24),
  taxa_efetiva numeric(9, 6) check (taxa_efetiva >= 0 and taxa_efetiva < 1),
  prazo_recebimento_dias integer check (prazo_recebimento_dias between 0 and 400),
  vigencia_inicio date not null,
  vigencia_fim date check (vigencia_fim >= vigencia_inicio),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint condicoes_pagamento_qualidade check ((taxa_efetiva is null) = (status_dado = 'pendente')),
  constraint condicoes_pagamento_parcelas check (modalidade = 'credito_parcelado' or parcelas = 1),
  constraint condicoes_pagamento_sem_sobreposicao exclude using gist (
    codigo with =, daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  )
);
comment on table public.condicoes_pagamento is 'Condicoes de pagamento (G = taxa efetiva). Prazo D+1 do cartao: hipotese H-01, sem documento.';

create table public.despesas_fixas (
  id uuid primary key default gen_random_uuid(),
  categoria text not null check (char_length(categoria) between 2 and 80),
  valor_mensal numeric(14, 4) check (valor_mensal >= 0),
  eh_financeira boolean not null default false,
  vigencia_inicio date not null,
  vigencia_fim date check (vigencia_fim >= vigencia_inicio),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint despesas_fixas_qualidade check ((valor_mensal is null) = (status_dado = 'pendente')),
  constraint despesas_fixas_sem_sobreposicao exclude using gist (
    categoria with =, daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  )
);
comment on table public.despesas_fixas is 'Despesas fixas mensais atribuidas ao segmento de baterias. Despesas financeiras ficam fora do preco.';

create table public.faturamento_previsto (
  id uuid primary key default gen_random_uuid(),
  valor_mensal numeric(14, 4) check (valor_mensal > 0),
  vigencia_inicio date not null,
  vigencia_fim date check (vigencia_fim >= vigencia_inicio),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint faturamento_previsto_qualidade check ((valor_mensal is null) = (status_dado = 'pendente')),
  constraint faturamento_previsto_sem_sobreposicao exclude using gist (
    daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  )
);
comment on table public.faturamento_previsto is 'Faturamento mensal previsto do segmento de baterias. Base do rateio estimado (REV-01).';

create table public.politicas_preco (
  id uuid primary key default gen_random_uuid(),
  margem_desejada numeric(9, 6) check (margem_desejada >= 0 and margem_desejada < 1),
  desconto_maximo_vendedor numeric(9, 6) check (desconto_maximo_vendedor >= 0 and desconto_maximo_vendedor < 1),
  base_custo text not null check (base_custo in ('aquisicao', 'reposicao')),
  condicao_pagamento_referencia text check (condicao_pagamento_referencia ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  vigencia_inicio date not null,
  vigencia_fim date check (vigencia_fim >= vigencia_inicio),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint politicas_preco_qualidade check ((margem_desejada is null) = (status_dado = 'pendente')),
  constraint politicas_preco_sem_sobreposicao exclude using gist (
    daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  )
);
comment on table public.politicas_preco is
  'Politica de preco: margem desejada (L), limite de desconto do Vendedor (vazio = nao configurado, RN-V02) e base de custo.';

-- REV-06: regras da bateria usada por categoria.
create table public.regras_bateria_usada (
  id uuid primary key default gen_random_uuid(),
  categoria_devolucao_id uuid not null references public.categorias_devolucao (id),
  adicional_sem_devolucao numeric(14, 4) check (adicional_sem_devolucao >= 0),
  beneficio_liquido numeric(14, 4) check (beneficio_liquido >= 0),
  percentual_despesas_adicional numeric(9, 6) check (percentual_despesas_adicional >= 0 and percentual_despesas_adicional < 1),
  vigencia_inicio date not null,
  vigencia_fim date check (vigencia_fim >= vigencia_inicio),
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint regras_bateria_usada_qualidade check (
    (status_dado = 'pendente')
    = (adicional_sem_devolucao is null or beneficio_liquido is null or percentual_despesas_adicional is null)
  ),
  constraint regras_bateria_usada_sem_sobreposicao exclude using gist (
    categoria_devolucao_id with =, daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  )
);
comment on table public.regras_bateria_usada is
  'REV-06: adicional sem devolucao (A), beneficio liquido (B) e despesas sobre o adicional (VarA) por categoria. '
  'O desconto comercial nunca incide sobre o adicional (H-02).';

-- ---------------------------------------------------------------------------
-- Gatilhos: controle, imutabilidade e auditoria
-- (comandos explicitos, sem SQL dinamico, para facilitar a revisao)
-- ---------------------------------------------------------------------------

create trigger fornecedores_preencher_controle before insert or update on public.fornecedores
for each row execute function private.preencher_controle();
create trigger fornecedores_auditoria after insert or update or delete on public.fornecedores
for each row execute function private.registrar_auditoria();

create trigger categorias_devolucao_preencher_controle before insert or update on public.categorias_devolucao
for each row execute function private.preencher_controle();
create trigger categorias_devolucao_auditoria after insert or update or delete on public.categorias_devolucao
for each row execute function private.registrar_auditoria();

create trigger produtos_preencher_controle before insert or update on public.produtos
for each row execute function private.preencher_controle();
create trigger produtos_auditoria after insert or update or delete on public.produtos
for each row execute function private.registrar_auditoria();

create trigger custos_aquisicao_preencher_controle before insert or update on public.custos_aquisicao
for each row execute function private.preencher_controle();
create trigger custos_aquisicao_auditoria after insert or update or delete on public.custos_aquisicao
for each row execute function private.registrar_auditoria();

create trigger custos_reposicao_preencher_controle before insert or update on public.custos_reposicao
for each row execute function private.preencher_controle();
create trigger custos_reposicao_auditoria after insert or update or delete on public.custos_reposicao
for each row execute function private.registrar_auditoria();

create trigger precos_tabela_preencher_controle before insert or update on public.precos_tabela
for each row execute function private.preencher_controle();
create trigger precos_tabela_auditoria after insert or update or delete on public.precos_tabela
for each row execute function private.registrar_auditoria();

create trigger tributos_venda_preencher_controle before insert or update on public.tributos_venda
for each row execute function private.preencher_controle();
create trigger tributos_venda_auditoria after insert or update or delete on public.tributos_venda
for each row execute function private.registrar_auditoria();

create trigger despesas_variaveis_preencher_controle before insert or update on public.despesas_variaveis
for each row execute function private.preencher_controle();
create trigger despesas_variaveis_auditoria after insert or update or delete on public.despesas_variaveis
for each row execute function private.registrar_auditoria();

create trigger condicoes_pagamento_preencher_controle before insert or update on public.condicoes_pagamento
for each row execute function private.preencher_controle();
create trigger condicoes_pagamento_auditoria after insert or update or delete on public.condicoes_pagamento
for each row execute function private.registrar_auditoria();

create trigger despesas_fixas_preencher_controle before insert or update on public.despesas_fixas
for each row execute function private.preencher_controle();
create trigger despesas_fixas_auditoria after insert or update or delete on public.despesas_fixas
for each row execute function private.registrar_auditoria();

create trigger faturamento_previsto_preencher_controle before insert or update on public.faturamento_previsto
for each row execute function private.preencher_controle();
create trigger faturamento_previsto_auditoria after insert or update or delete on public.faturamento_previsto
for each row execute function private.registrar_auditoria();

create trigger politicas_preco_preencher_controle before insert or update on public.politicas_preco
for each row execute function private.preencher_controle();
create trigger politicas_preco_auditoria after insert or update or delete on public.politicas_preco
for each row execute function private.registrar_auditoria();

create trigger regras_bateria_usada_preencher_controle before insert or update on public.regras_bateria_usada
for each row execute function private.preencher_controle();
create trigger regras_bateria_usada_auditoria after insert or update or delete on public.regras_bateria_usada
for each row execute function private.registrar_auditoria();

create trigger custos_aquisicao_imutavel before update or delete on public.custos_aquisicao
for each row execute function private.bloquear_alteracao_historico();

create trigger custos_reposicao_imutavel before update or delete on public.custos_reposicao
for each row execute function private.bloquear_alteracao_historico();

create trigger precos_tabela_somente_vigencia before update on public.precos_tabela
for each row execute function private.permitir_somente_colunas('vigencia_fim', 'observacoes');

create trigger tributos_venda_somente_vigencia before update on public.tributos_venda
for each row execute function private.permitir_somente_colunas('vigencia_fim', 'observacoes');

create trigger despesas_variaveis_somente_vigencia before update on public.despesas_variaveis
for each row execute function private.permitir_somente_colunas('vigencia_fim', 'observacoes');

create trigger condicoes_pagamento_somente_vigencia before update on public.condicoes_pagamento
for each row execute function private.permitir_somente_colunas('vigencia_fim', 'observacoes');

create trigger despesas_fixas_somente_vigencia before update on public.despesas_fixas
for each row execute function private.permitir_somente_colunas('vigencia_fim', 'observacoes');

create trigger faturamento_previsto_somente_vigencia before update on public.faturamento_previsto
for each row execute function private.permitir_somente_colunas('vigencia_fim', 'observacoes');

create trigger politicas_preco_somente_vigencia before update on public.politicas_preco
for each row execute function private.permitir_somente_colunas('vigencia_fim', 'observacoes');

create trigger regras_bateria_usada_somente_vigencia before update on public.regras_bateria_usada
for each row execute function private.permitir_somente_colunas('vigencia_fim', 'observacoes');

-- ---------------------------------------------------------------------------
-- RLS: Administrador e Gestor ativos leem, criam e alteram. Ninguem apaga.
-- Custos nao recebem permissao de UPDATE (historico imutavel).
-- ---------------------------------------------------------------------------

alter table public.fornecedores enable row level security;
revoke all on public.fornecedores from anon, authenticated;
grant select, insert, update on public.fornecedores to authenticated;
create policy "fornecedores: admin e gestor leem" on public.fornecedores for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "fornecedores: admin e gestor criam" on public.fornecedores for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "fornecedores: admin e gestor alteram" on public.fornecedores for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.categorias_devolucao enable row level security;
revoke all on public.categorias_devolucao from anon, authenticated;
grant select, insert, update on public.categorias_devolucao to authenticated;
create policy "categorias_devolucao: admin e gestor leem" on public.categorias_devolucao for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "categorias_devolucao: admin e gestor criam" on public.categorias_devolucao for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "categorias_devolucao: admin e gestor alteram" on public.categorias_devolucao for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.produtos enable row level security;
revoke all on public.produtos from anon, authenticated;
grant select, insert, update on public.produtos to authenticated;
create policy "produtos: admin e gestor leem" on public.produtos for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "produtos: admin e gestor criam" on public.produtos for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "produtos: admin e gestor alteram" on public.produtos for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.custos_aquisicao enable row level security;
revoke all on public.custos_aquisicao from anon, authenticated;
grant select, insert on public.custos_aquisicao to authenticated;
create policy "custos_aquisicao: admin e gestor leem" on public.custos_aquisicao for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "custos_aquisicao: admin e gestor criam" on public.custos_aquisicao for insert to authenticated
with check ((select private.e_gestor_ou_admin()));

alter table public.custos_reposicao enable row level security;
revoke all on public.custos_reposicao from anon, authenticated;
grant select, insert on public.custos_reposicao to authenticated;
create policy "custos_reposicao: admin e gestor leem" on public.custos_reposicao for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "custos_reposicao: admin e gestor criam" on public.custos_reposicao for insert to authenticated
with check ((select private.e_gestor_ou_admin()));

alter table public.precos_tabela enable row level security;
revoke all on public.precos_tabela from anon, authenticated;
grant select, insert, update on public.precos_tabela to authenticated;
create policy "precos_tabela: admin e gestor leem" on public.precos_tabela for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "precos_tabela: admin e gestor criam" on public.precos_tabela for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "precos_tabela: admin e gestor alteram" on public.precos_tabela for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.tributos_venda enable row level security;
revoke all on public.tributos_venda from anon, authenticated;
grant select, insert, update on public.tributos_venda to authenticated;
create policy "tributos_venda: admin e gestor leem" on public.tributos_venda for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "tributos_venda: admin e gestor criam" on public.tributos_venda for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "tributos_venda: admin e gestor alteram" on public.tributos_venda for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.despesas_variaveis enable row level security;
revoke all on public.despesas_variaveis from anon, authenticated;
grant select, insert, update on public.despesas_variaveis to authenticated;
create policy "despesas_variaveis: admin e gestor leem" on public.despesas_variaveis for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "despesas_variaveis: admin e gestor criam" on public.despesas_variaveis for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "despesas_variaveis: admin e gestor alteram" on public.despesas_variaveis for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.condicoes_pagamento enable row level security;
revoke all on public.condicoes_pagamento from anon, authenticated;
grant select, insert, update on public.condicoes_pagamento to authenticated;
create policy "condicoes_pagamento: admin e gestor leem" on public.condicoes_pagamento for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "condicoes_pagamento: admin e gestor criam" on public.condicoes_pagamento for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "condicoes_pagamento: admin e gestor alteram" on public.condicoes_pagamento for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.despesas_fixas enable row level security;
revoke all on public.despesas_fixas from anon, authenticated;
grant select, insert, update on public.despesas_fixas to authenticated;
create policy "despesas_fixas: admin e gestor leem" on public.despesas_fixas for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "despesas_fixas: admin e gestor criam" on public.despesas_fixas for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "despesas_fixas: admin e gestor alteram" on public.despesas_fixas for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.faturamento_previsto enable row level security;
revoke all on public.faturamento_previsto from anon, authenticated;
grant select, insert, update on public.faturamento_previsto to authenticated;
create policy "faturamento_previsto: admin e gestor leem" on public.faturamento_previsto for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "faturamento_previsto: admin e gestor criam" on public.faturamento_previsto for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "faturamento_previsto: admin e gestor alteram" on public.faturamento_previsto for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.politicas_preco enable row level security;
revoke all on public.politicas_preco from anon, authenticated;
grant select, insert, update on public.politicas_preco to authenticated;
create policy "politicas_preco: admin e gestor leem" on public.politicas_preco for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "politicas_preco: admin e gestor criam" on public.politicas_preco for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "politicas_preco: admin e gestor alteram" on public.politicas_preco for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.regras_bateria_usada enable row level security;
revoke all on public.regras_bateria_usada from anon, authenticated;
grant select, insert, update on public.regras_bateria_usada to authenticated;
create policy "regras_bateria_usada: admin e gestor leem" on public.regras_bateria_usada for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "regras_bateria_usada: admin e gestor criam" on public.regras_bateria_usada for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "regras_bateria_usada: admin e gestor alteram" on public.regras_bateria_usada for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

-- ---------------------------------------------------------------------------
-- REV-05: prontidao do banco financeiro
-- Le uma linha de uma tabela financeira com privilegio do dono e devolve
-- somente true. Nao expoe dados, nao escreve nada.
-- ---------------------------------------------------------------------------

create or replace function public.verificar_prontidao_banco()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform 1 from public.politicas_preco limit 1;
  perform 1 from public.regras_bateria_usada limit 1;
  return true;
end;
$$;

comment on function public.verificar_prontidao_banco() is
  'REV-05: confirma que as tabelas financeiras existem e respondem. Devolve somente true; nunca dados.';
revoke all on function public.verificar_prontidao_banco() from public;
grant execute on function public.verificar_prontidao_banco() to anon, authenticated;
