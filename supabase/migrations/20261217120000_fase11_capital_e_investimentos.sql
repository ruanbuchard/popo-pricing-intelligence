-- Fase 11: capital operacional (Rentabilidade) e projetos de investimento (ROI e investimentos).
--
-- Migration aditiva: cria tabelas novas e funcoes. Nada existente e alterado.
-- Dados fictícios apenas. Somente Administrador e Gestor leem e gravam (RLS).
-- Valores ausentes ficam nulos e exigem qualidade "pendente": nunca viram zero.

-- ---------------------------------------------------------------------------
-- Capital operacional informado
-- ---------------------------------------------------------------------------
create table public.capital_operacional (
  id uuid primary key default gen_random_uuid(),
  segmento text not null default 'baterias' check (segmento ~ '^[a-z0-9_-]{2,30}$'),
  competencia date not null check (extract(day from competencia) = 1),
  -- inicio/fim do mes permitem capital medio; referencia = posicao unica informada.
  momento text not null check (momento in ('inicio', 'fim', 'referencia')),
  modo text not null check (modo in ('consolidado', 'detalhado')),
  capital_consolidado numeric(16, 4) check (capital_consolidado > 0),
  estoque numeric(16, 4) check (estoque >= 0),
  contas_receber numeric(16, 4) check (contas_receber >= 0),
  disponibilidades numeric(16, 4) check (disponibilidades >= 0),
  equipamentos numeric(16, 4) check (equipamentos >= 0),
  instalacoes numeric(16, 4) check (instalacoes >= 0),
  veiculos numeric(16, 4) check (veiculos >= 0),
  outros_ativos numeric(16, 4) check (outros_ativos >= 0),
  fornecedores numeric(16, 4) check (fornecedores >= 0),
  outros_passivos numeric(16, 4) check (outros_passivos >= 0),
  criterio_avaliacao text not null check (char_length(criterio_avaliacao) between 2 and 300),
  ativo boolean not null default true,
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  observacoes text check (char_length(observacoes) <= 1000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  -- Um modo por registro: componentes OU valor consolidado (evita contar o mesmo ativo duas vezes).
  constraint capital_operacional_fontes_separadas check (
    (modo = 'consolidado' and estoque is null and contas_receber is null and disponibilidades is null and equipamentos is null
      and instalacoes is null and veiculos is null and outros_ativos is null and fornecedores is null and outros_passivos is null)
    or (modo = 'detalhado' and capital_consolidado is null)
  ),
  -- Valor em branco so com qualidade pendente.
  constraint capital_operacional_ausente_e_pendente check (
    status_dado = 'pendente'
    or (modo = 'consolidado' and capital_consolidado is not null)
    or (modo = 'detalhado' and estoque is not null and contas_receber is not null and disponibilidades is not null
      and equipamentos is not null and instalacoes is not null and veiculos is not null and outros_ativos is not null
      and fornecedores is not null and outros_passivos is not null)
  )
);
-- Uma posicao ativa por segmento, mes e momento.
create unique index capital_operacional_posicao_unica on public.capital_operacional (segmento, competencia, momento) where ativo;
comment on table public.capital_operacional is
  'Fase 11: capital operacional informado (ativos operacionais menos passivos operacionais) por segmento e mes. Nao e capital social, patrimonio liquido nem capital investido. Dividas financeiras nao entram como passivo operacional.';

create trigger capital_operacional_preencher_controle before insert or update on public.capital_operacional
for each row execute function private.preencher_controle();
create trigger capital_operacional_auditoria after insert or update or delete on public.capital_operacional
for each row execute function private.registrar_auditoria();
-- Segmento, mes, momento e modo nao mudam: para outra posicao, cadastre outro registro.
create trigger capital_operacional_campos_fixos before update on public.capital_operacional
for each row execute function private.permitir_somente_colunas(
  'capital_consolidado', 'estoque', 'contas_receber', 'disponibilidades', 'equipamentos', 'instalacoes', 'veiculos',
  'outros_ativos', 'fornecedores', 'outros_passivos', 'criterio_avaliacao', 'ativo', 'status_dado', 'origem',
  'data_referencia', 'responsavel', 'observacoes'
);

alter table public.capital_operacional enable row level security;
revoke all on public.capital_operacional from anon, authenticated;
grant select, insert, update on public.capital_operacional to authenticated;
create policy "capital_operacional: admin e gestor leem" on public.capital_operacional for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "capital_operacional: admin e gestor criam" on public.capital_operacional for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "capital_operacional: admin e gestor alteram" on public.capital_operacional for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

-- ---------------------------------------------------------------------------
-- Projetos de investimento
-- ---------------------------------------------------------------------------
create table public.investimentos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  nome text not null check (char_length(nome) between 2 and 80),
  categoria text not null check (categoria in ('marketing', 'equipamentos', 'tecnologia', 'expansao', 'reducao_custos', 'outros')),
  descricao text check (char_length(descricao) <= 1000),
  investimento_inicial numeric(16, 4) check (investimento_inicial > 0),
  capital_giro_adicional numeric(16, 4) not null default 0 check (capital_giro_adicional >= 0),
  data_inicio date not null,
  horizonte integer not null check (horizonte between 1 and 120),
  periodicidade text not null check (periodicidade in ('mensal', 'anual')),
  modo_fluxo text not null check (modo_fluxo in ('constante', 'variavel')),
  beneficio_constante numeric(16, 4) check (beneficio_constante >= 0),
  custo_constante numeric(16, 4) check (custo_constante >= 0),
  valor_residual numeric(16, 4) not null default 0 check (valor_residual >= 0),
  tma numeric(9, 6) check (tma > -1),
  tma_periodicidade text not null default 'mensal' check (tma_periodicidade in ('mensal', 'anual')),
  premissas text check (char_length(premissas) <= 2000),
  ativo boolean not null default true,
  status_dado public.status_dado not null,
  origem text not null check (char_length(origem) between 2 and 200),
  data_referencia date not null,
  responsavel text not null check (char_length(responsavel) between 2 and 120),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  -- Fluxo constante: valores no cabecalho; variavel: valores por periodo (sem preenchimento duplicado).
  constraint investimentos_modo_fluxo check (
    (modo_fluxo = 'variavel' and beneficio_constante is null and custo_constante is null)
    or modo_fluxo = 'constante'
  ),
  constraint investimentos_ausente_e_pendente check (
    status_dado = 'pendente'
    or (investimento_inicial is not null and (modo_fluxo = 'variavel' or (beneficio_constante is not null and custo_constante is not null)))
  )
);
comment on table public.investimentos is
  'Fase 11: projetos de investimento ficticios para ROI, Payback, VPL e TIR. Fluxos incrementais projetados, nao resultados realizados. TMA nunca e presumida.';

create table public.investimento_fluxos (
  id uuid primary key default gen_random_uuid(),
  investimento_id uuid not null references public.investimentos (id),
  periodo integer not null check (periodo between 1 and 120),
  beneficio numeric(16, 4) not null check (beneficio >= 0),
  custo numeric(16, 4) not null check (custo >= 0),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint investimento_fluxos_periodo_unico unique (investimento_id, periodo)
);
comment on table public.investimento_fluxos is
  'Fase 11: beneficio economico e custos incrementais por periodo (fim do periodo) de um investimento com fluxo variavel.';

create or replace function private.exigir_fluxo_variavel()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.investimentos i
    where i.id = new.investimento_id and i.modo_fluxo = 'variavel' and new.periodo <= i.horizonte
  ) then
    raise exception 'Fluxos por periodo so podem ser registrados em investimentos de fluxo variavel e dentro do horizonte.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger investimentos_preencher_controle before insert or update on public.investimentos
for each row execute function private.preencher_controle();
create trigger investimentos_auditoria after insert or update or delete on public.investimentos
for each row execute function private.registrar_auditoria();
create trigger investimentos_codigo_fixo before update on public.investimentos
for each row execute function private.permitir_somente_colunas(
  'nome', 'categoria', 'descricao', 'investimento_inicial', 'capital_giro_adicional', 'data_inicio', 'horizonte',
  'periodicidade', 'beneficio_constante', 'custo_constante', 'valor_residual', 'tma', 'tma_periodicidade',
  'premissas', 'ativo', 'status_dado', 'origem', 'data_referencia', 'responsavel'
);

create trigger investimento_fluxos_exige_variavel before insert or update on public.investimento_fluxos
for each row execute function private.exigir_fluxo_variavel();
create trigger investimento_fluxos_preencher_controle before insert or update on public.investimento_fluxos
for each row execute function private.preencher_controle();
create trigger investimento_fluxos_auditoria after insert or update or delete on public.investimento_fluxos
for each row execute function private.registrar_auditoria();

alter table public.investimentos enable row level security;
revoke all on public.investimentos from anon, authenticated;
grant select, insert, update on public.investimentos to authenticated;
create policy "investimentos: admin e gestor leem" on public.investimentos for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "investimentos: admin e gestor criam" on public.investimentos for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "investimentos: admin e gestor alteram" on public.investimentos for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

-- Fluxos sao premissas de planejamento: podem ser substituidos; a auditoria guarda o historico.
alter table public.investimento_fluxos enable row level security;
revoke all on public.investimento_fluxos from anon, authenticated;
grant select, insert, update, delete on public.investimento_fluxos to authenticated;
create policy "investimento_fluxos: admin e gestor leem" on public.investimento_fluxos for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "investimento_fluxos: admin e gestor criam" on public.investimento_fluxos for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "investimento_fluxos: admin e gestor alteram" on public.investimento_fluxos for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));
create policy "investimento_fluxos: admin e gestor removem" on public.investimento_fluxos for delete to authenticated
using ((select private.e_gestor_ou_admin()));

-- Grava o projeto e seus fluxos por periodo em uma unica transacao (RLS preservado).
create or replace function public.salvar_investimento(p_projeto jsonb, p_fluxos jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := nullif(p_projeto ->> 'id', '')::uuid;
  v_modo text;
begin
  if jsonb_typeof(coalesce(p_fluxos, '[]'::jsonb)) <> 'array' then
    raise exception 'Fluxos precisam ser uma lista.' using errcode = 'P0001';
  end if;
  if v_id is null then
    insert into public.investimentos (
      codigo, nome, categoria, descricao, investimento_inicial, capital_giro_adicional, data_inicio, horizonte, periodicidade,
      modo_fluxo, beneficio_constante, custo_constante, valor_residual, tma, tma_periodicidade, premissas,
      status_dado, origem, data_referencia, responsavel
    ) values (
      p_projeto ->> 'codigo', p_projeto ->> 'nome', p_projeto ->> 'categoria', nullif(p_projeto ->> 'descricao', ''),
      (p_projeto ->> 'investimento_inicial')::numeric, coalesce((p_projeto ->> 'capital_giro_adicional')::numeric, 0),
      (p_projeto ->> 'data_inicio')::date, (p_projeto ->> 'horizonte')::integer, p_projeto ->> 'periodicidade',
      p_projeto ->> 'modo_fluxo', (p_projeto ->> 'beneficio_constante')::numeric, (p_projeto ->> 'custo_constante')::numeric,
      coalesce((p_projeto ->> 'valor_residual')::numeric, 0), (p_projeto ->> 'tma')::numeric, coalesce(p_projeto ->> 'tma_periodicidade', 'mensal'),
      nullif(p_projeto ->> 'premissas', ''),
      (p_projeto ->> 'status_dado')::public.status_dado, p_projeto ->> 'origem', (p_projeto ->> 'data_referencia')::date, p_projeto ->> 'responsavel'
    )
    returning id, modo_fluxo into v_id, v_modo;
  else
    -- O modo de fluxo nao muda (evita fluxos orfaos); os fluxos antigos sao substituidos.
    delete from public.investimento_fluxos where investimento_id = v_id;
    update public.investimentos set
      nome = p_projeto ->> 'nome',
      categoria = p_projeto ->> 'categoria',
      descricao = nullif(p_projeto ->> 'descricao', ''),
      investimento_inicial = (p_projeto ->> 'investimento_inicial')::numeric,
      capital_giro_adicional = coalesce((p_projeto ->> 'capital_giro_adicional')::numeric, 0),
      data_inicio = (p_projeto ->> 'data_inicio')::date,
      horizonte = (p_projeto ->> 'horizonte')::integer,
      periodicidade = p_projeto ->> 'periodicidade',
      beneficio_constante = (p_projeto ->> 'beneficio_constante')::numeric,
      custo_constante = (p_projeto ->> 'custo_constante')::numeric,
      valor_residual = coalesce((p_projeto ->> 'valor_residual')::numeric, 0),
      tma = (p_projeto ->> 'tma')::numeric,
      tma_periodicidade = coalesce(p_projeto ->> 'tma_periodicidade', 'mensal'),
      premissas = nullif(p_projeto ->> 'premissas', ''),
      status_dado = (p_projeto ->> 'status_dado')::public.status_dado,
      origem = p_projeto ->> 'origem',
      data_referencia = (p_projeto ->> 'data_referencia')::date,
      responsavel = p_projeto ->> 'responsavel'
    where id = v_id
    returning modo_fluxo into v_modo;
    if v_modo is null then
      raise exception 'Investimento nao encontrado ou sem permissao para alterar.' using errcode = 'P0001';
    end if;
  end if;

  if v_modo = 'constante' and jsonb_array_length(coalesce(p_fluxos, '[]'::jsonb)) > 0 then
    raise exception 'Investimento de fluxo constante nao recebe fluxos por periodo.' using errcode = 'P0001';
  end if;

  insert into public.investimento_fluxos (investimento_id, periodo, beneficio, custo)
  select v_id, (f ->> 'periodo')::integer, (f ->> 'beneficio')::numeric, (f ->> 'custo')::numeric
  from jsonb_array_elements(coalesce(p_fluxos, '[]'::jsonb)) f;

  return v_id;
end;
$$;
comment on function public.salvar_investimento(jsonb, jsonb) is
  'Fase 11: grava projeto de investimento e fluxos por periodo em uma unica transacao. Respeita RLS (security invoker).';
revoke all on function public.salvar_investimento(jsonb, jsonb) from public, anon;
grant execute on function public.salvar_investimento(jsonb, jsonb) to authenticated;
