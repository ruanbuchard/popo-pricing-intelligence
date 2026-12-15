-- Fase 10.1: composicao do custo efetivo, despesas variaveis em reais por
-- unidade e premissas da projecao mensal (DRE gerencial projetada).
-- Somente acrescenta: colunas opcionais, tabelas novas, RLS, auditoria.
-- Nenhuma coluna, constraint ou dado existente e alterado ou removido.

-- 1. Custo efetivo de aquisicao (detalhamento opcional) ----------------------
-- Sem detalhamento, o registro continua consolidado (como na v0.9.0).
-- Com detalhamento, o custo_unitario TEM de ser a soma dos componentes:
-- o banco recusa valores divergentes, o que impede a dupla contagem.
alter table public.custos_aquisicao
  add column valor_mercadoria numeric(14, 4) check (valor_mercadoria > 0),
  add column frete numeric(14, 4) check (frete >= 0),
  add column seguro numeric(14, 4) check (seguro >= 0),
  add column tributos_nao_recuperaveis numeric(14, 4) check (tributos_nao_recuperaveis >= 0),
  add column outras_despesas_aquisicao numeric(14, 4) check (outras_despesas_aquisicao >= 0),
  add column desconto_fornecedor numeric(14, 4) check (desconto_fornecedor >= 0),
  add column bonificacao numeric(14, 4) check (bonificacao >= 0),
  add column creditos_recuperaveis numeric(14, 4) check (creditos_recuperaveis >= 0);

alter table public.custos_aquisicao
  add constraint custos_aquisicao_componentes_exigem_mercadoria check (
    valor_mercadoria is not null
    or (frete is null and seguro is null and tributos_nao_recuperaveis is null
        and outras_despesas_aquisicao is null and desconto_fornecedor is null
        and bonificacao is null and creditos_recuperaveis is null)
  ),
  add constraint custos_aquisicao_soma_dos_componentes check (
    valor_mercadoria is null
    or custo_unitario = valor_mercadoria
      + coalesce(frete, 0) + coalesce(seguro, 0) + coalesce(tributos_nao_recuperaveis, 0)
      + coalesce(outras_despesas_aquisicao, 0)
      - coalesce(desconto_fornecedor, 0) - coalesce(bonificacao, 0) - coalesce(creditos_recuperaveis, 0)
  );

comment on column public.custos_aquisicao.valor_mercadoria is
  'Fase 10: valor da mercadoria. Preenchido so quando o custo e detalhado; o custo_unitario passa a ser o custo efetivo (soma dos componentes).';
comment on column public.custos_aquisicao.bonificacao is
  'Fase 10: bonificacao em reais por unidade. Tratamento conforme metodologia validada (hipotese H-10).';
comment on column public.custos_aquisicao.creditos_recuperaveis is
  'Fase 10: creditos tributarios recuperaveis por unidade. O regime tributario real nao e presumido (hipotese H-10).';

-- 2. Despesas variaveis em reais por unidade ---------------------------------
create table public.despesas_variaveis_unitarias (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 80),
  natureza text not null default 'operacional' check (natureza = 'operacional'),
  valor_unitario numeric(14, 4) check (valor_unitario >= 0),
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
  constraint despesas_variaveis_unitarias_qualidade check ((valor_unitario is null) = (status_dado = 'pendente')),
  constraint despesas_variaveis_unitarias_sem_sobreposicao exclude using gist (
    nome with =, daterange(vigencia_inicio, vigencia_fim, '[]') with &&
  )
);
comment on table public.despesas_variaveis_unitarias is
  'Fase 10: despesas variaveis operacionais em reais por unidade vendida (ex.: embalagem, descarte). Somam-se ao custo unitario no preco; nunca repetem um percentual de despesas_variaveis nem um componente do custo de aquisicao.';

create trigger despesas_variaveis_unitarias_preencher_controle before insert or update on public.despesas_variaveis_unitarias
for each row execute function private.preencher_controle();
create trigger despesas_variaveis_unitarias_auditoria after insert or update or delete on public.despesas_variaveis_unitarias
for each row execute function private.registrar_auditoria();
create trigger despesas_variaveis_unitarias_somente_vigencia before update on public.despesas_variaveis_unitarias
for each row execute function private.permitir_somente_colunas('vigencia_fim', 'observacoes');

alter table public.despesas_variaveis_unitarias enable row level security;
revoke all on public.despesas_variaveis_unitarias from anon, authenticated;
grant select, insert, update on public.despesas_variaveis_unitarias to authenticated;
create policy "despesas_variaveis_unitarias: admin e gestor leem" on public.despesas_variaveis_unitarias for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "despesas_variaveis_unitarias: admin e gestor criam" on public.despesas_variaveis_unitarias for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "despesas_variaveis_unitarias: admin e gestor alteram" on public.despesas_variaveis_unitarias for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

-- 3. Projecoes mensais do resultado (premissas da DRE gerencial) -------------
-- Uma projecao e um cenario de planejamento, nao uma venda realizada.
-- modo 'consolidado': valores agregados informados pelo gestor (colunas abaixo).
-- modo 'composicao': itens previstos (produto x quantidade x preco) e mix de
--   modalidades; os valores agregados ficam vazios para nao misturar as fontes.
create table public.projecoes_resultado (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  nome text not null check (char_length(nome) between 2 and 80),
  competencia date not null check (extract(day from competencia) = 1),
  modo text not null check (modo in ('consolidado', 'composicao')),
  receita_bruta numeric(16, 4) check (receita_bruta > 0),
  descontos numeric(16, 4) check (descontos >= 0),
  tributos numeric(16, 4) check (tributos >= 0),
  cmv numeric(16, 4) check (cmv >= 0),
  despesas_variaveis numeric(16, 4) check (despesas_variaveis >= 0),
  taxas_financeiras numeric(16, 4) check (taxas_financeiras >= 0),
  despesas_fixas numeric(16, 4) check (despesas_fixas >= 0),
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
  constraint projecoes_resultado_fontes_separadas check (
    modo = 'consolidado'
    or (receita_bruta is null and descontos is null and tributos is null and cmv is null
        and despesas_variaveis is null and taxas_financeiras is null and despesas_fixas is null)
  )
);
comment on table public.projecoes_resultado is
  'Fase 10: premissas de projecao mensal da DRE gerencial (segmento de baterias). Planejamento, nao resultado realizado.';

create table public.projecao_itens (
  id uuid primary key default gen_random_uuid(),
  projecao_id uuid not null references public.projecoes_resultado (id),
  produto_id uuid not null references public.produtos (id),
  quantidade numeric(12, 2) not null check (quantidade > 0),
  preco_venda numeric(14, 4) check (preco_venda > 0),
  desconto numeric(9, 6) not null default 0 check (desconto >= 0 and desconto < 1),
  custo_unitario numeric(14, 4) check (custo_unitario > 0),
  observacoes text check (char_length(observacoes) <= 500),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint projecao_itens_produto_unico unique (projecao_id, produto_id)
);
comment on table public.projecao_itens is
  'Fase 10: composicao prevista das vendas. preco_venda vazio = preco de tabela vigente; custo_unitario vazio = custo efetivo vigente (cada origem e identificada no calculo).';

create table public.projecao_modalidades (
  id uuid primary key default gen_random_uuid(),
  projecao_id uuid not null references public.projecoes_resultado (id),
  condicao_codigo text not null check (condicao_codigo ~ '^[A-Z0-9][A-Z0-9_-]{1,19}$'),
  participacao numeric(9, 6) not null check (participacao > 0 and participacao <= 1),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid,
  atualizado_por uuid,
  constraint projecao_modalidades_unica unique (projecao_id, condicao_codigo)
);
comment on table public.projecao_modalidades is
  'Fase 10: participacao de cada modalidade de recebimento no faturamento da projecao. A soma precisa ser 100% (validada no motor).';

-- So a projecao em modo composicao aceita itens e modalidades.
create or replace function private.exigir_projecao_composicao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.projecoes_resultado p where p.id = new.projecao_id and p.modo = 'composicao'
  ) then
    raise exception 'Itens e modalidades so podem ser registrados em projecoes por composicao de vendas.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- O modo de uma projecao nao muda depois de criada (evita misturar fontes).
create trigger projecoes_resultado_modo_fixo before update on public.projecoes_resultado
for each row execute function private.permitir_somente_colunas(
  'nome', 'receita_bruta', 'descontos', 'tributos', 'cmv', 'despesas_variaveis', 'taxas_financeiras', 'despesas_fixas',
  'ativo', 'status_dado', 'origem', 'data_referencia', 'responsavel', 'observacoes'
);

create trigger projecoes_resultado_preencher_controle before insert or update on public.projecoes_resultado
for each row execute function private.preencher_controle();
create trigger projecoes_resultado_auditoria after insert or update or delete on public.projecoes_resultado
for each row execute function private.registrar_auditoria();

create trigger projecao_itens_exige_composicao before insert or update on public.projecao_itens
for each row execute function private.exigir_projecao_composicao();
create trigger projecao_itens_preencher_controle before insert or update on public.projecao_itens
for each row execute function private.preencher_controle();
create trigger projecao_itens_auditoria after insert or update or delete on public.projecao_itens
for each row execute function private.registrar_auditoria();

create trigger projecao_modalidades_exige_composicao before insert or update on public.projecao_modalidades
for each row execute function private.exigir_projecao_composicao();
create trigger projecao_modalidades_preencher_controle before insert or update on public.projecao_modalidades
for each row execute function private.preencher_controle();
create trigger projecao_modalidades_auditoria after insert or update or delete on public.projecao_modalidades
for each row execute function private.registrar_auditoria();

-- RLS: somente Administrador e Gestor. Itens e modalidades podem ser removidos
-- (sao premissas de planejamento, nao registros de negocio); a auditoria guarda o historico.
alter table public.projecoes_resultado enable row level security;
revoke all on public.projecoes_resultado from anon, authenticated;
grant select, insert, update on public.projecoes_resultado to authenticated;
create policy "projecoes_resultado: admin e gestor leem" on public.projecoes_resultado for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "projecoes_resultado: admin e gestor criam" on public.projecoes_resultado for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "projecoes_resultado: admin e gestor alteram" on public.projecoes_resultado for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));

alter table public.projecao_itens enable row level security;
revoke all on public.projecao_itens from anon, authenticated;
grant select, insert, update, delete on public.projecao_itens to authenticated;
create policy "projecao_itens: admin e gestor leem" on public.projecao_itens for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "projecao_itens: admin e gestor criam" on public.projecao_itens for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "projecao_itens: admin e gestor alteram" on public.projecao_itens for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));
create policy "projecao_itens: admin e gestor removem" on public.projecao_itens for delete to authenticated
using ((select private.e_gestor_ou_admin()));

alter table public.projecao_modalidades enable row level security;
revoke all on public.projecao_modalidades from anon, authenticated;
grant select, insert, update, delete on public.projecao_modalidades to authenticated;
create policy "projecao_modalidades: admin e gestor leem" on public.projecao_modalidades for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "projecao_modalidades: admin e gestor criam" on public.projecao_modalidades for insert to authenticated
with check ((select private.e_gestor_ou_admin()));
create policy "projecao_modalidades: admin e gestor alteram" on public.projecao_modalidades for update to authenticated
using ((select private.e_gestor_ou_admin())) with check ((select private.e_gestor_ou_admin()));
create policy "projecao_modalidades: admin e gestor removem" on public.projecao_modalidades for delete to authenticated
using ((select private.e_gestor_ou_admin()));
