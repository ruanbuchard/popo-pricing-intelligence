-- Fase 12.1: central de importacao controlada (aditiva).
-- Necessidade: guardar a previa validada de um arquivo antes da gravacao, gravar os
-- registros novos numa unica transacao depois da confirmacao explicita e manter a
-- rastreabilidade (qual importacao criou cada registro). Nenhuma tabela, coluna ou
-- dado existente e removido ou alterado; registros existentes nunca sao sobrescritos.

create table public.importacoes (
  id uuid primary key default gen_random_uuid(),
  modelo text not null check (modelo in (
    'fornecedores', 'produtos', 'custos_aquisicao', 'custos_reposicao', 'precos_tabela',
    'despesas_fixas', 'despesas_variaveis', 'despesas_variaveis_unitarias', 'tributos_venda'
  )),
  nome_arquivo text not null check (char_length(nome_arquivo) between 1 and 200),
  hash_arquivo text not null check (hash_arquivo ~ '^[0-9a-f]{64}$'),
  tamanho_bytes integer not null check (tamanho_bytes > 0),
  status text not null default 'validada' check (status in ('validada', 'confirmada', 'cancelada')),
  total_linhas integer not null check (total_linhas >= 0),
  novos integer not null check (novos >= 0),
  existentes integer not null check (existentes >= 0),
  erros integer not null check (erros >= 0),
  -- Linhas normalizadas pelo servidor (valores em texto decimal, sem formulas) e o resultado
  -- da validacao de cada uma. So as linhas com acao 'novo' podem ser gravadas.
  linhas jsonb not null check (jsonb_typeof(linhas) = 'array'),
  resultado jsonb,
  processado_em timestamptz not null default now(),
  confirmado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  criado_por uuid references auth.users (id),
  atualizado_por uuid references auth.users (id),
  check ((status = 'confirmada') = (confirmado_em is not null))
);

comment on table public.importacoes is
  'Fase 12.1: previa validada de um arquivo de importacao. Nada e gravado nos cadastros no upload; a gravacao so ocorre em confirmar_importacao, depois da confirmacao explicita.';

-- Idempotencia: o mesmo arquivo (mesmo conteudo) nao e confirmado duas vezes para o mesmo modelo.
create unique index importacoes_arquivo_confirmado_uma_vez on public.importacoes (modelo, hash_arquivo) where status = 'confirmada';

create trigger importacoes_preencher_controle before insert or update on public.importacoes
for each row execute function private.preencher_controle();
create trigger importacoes_auditoria after insert or update or delete on public.importacoes
for each row execute function private.registrar_auditoria();
-- Depois de criada, so mudam situacao e resultado: a previa nao pode ser trocada.
create trigger importacoes_previa_fixa before update on public.importacoes
for each row execute function private.permitir_somente_colunas('status', 'resultado', 'confirmado_em');

alter table public.importacoes enable row level security;
revoke all on public.importacoes from anon, authenticated;
grant select, insert, update on public.importacoes to authenticated;
create policy "importacoes: admin e gestor leem" on public.importacoes for select to authenticated
using ((select private.e_gestor_ou_admin()));
create policy "importacoes: admin e gestor criam" on public.importacoes for insert to authenticated
with check ((select private.e_gestor_ou_admin()) and status = 'validada');
create policy "importacoes: admin e gestor alteram" on public.importacoes for update to authenticated
using ((select private.e_gestor_ou_admin()) and status = 'validada') with check ((select private.e_gestor_ou_admin()));

-- Rastreabilidade: qual importacao criou o registro (vazio para cadastros feitos na tela).
alter table public.fornecedores add column importacao_id uuid references public.importacoes (id);
alter table public.produtos add column importacao_id uuid references public.importacoes (id);
alter table public.custos_aquisicao add column importacao_id uuid references public.importacoes (id);
alter table public.custos_reposicao add column importacao_id uuid references public.importacoes (id);
alter table public.precos_tabela add column importacao_id uuid references public.importacoes (id);
alter table public.despesas_fixas add column importacao_id uuid references public.importacoes (id);
alter table public.despesas_variaveis add column importacao_id uuid references public.importacoes (id);
alter table public.despesas_variaveis_unitarias add column importacao_id uuid references public.importacoes (id);
alter table public.tributos_venda add column importacao_id uuid references public.importacoes (id);

-- ---------------------------------------------------------------------------
-- Gravacao transacional. security invoker: valem a RLS, as restricoes e os gatilhos
-- de auditoria de cada cadastro. Qualquer erro desfaz a importacao inteira.
create or replace function public.confirmar_importacao(p_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.importacoes%rowtype;
  l jsonb;
  d jsonb;
  v_gravados integer := 0;
  v_ja_existiam integer := 0;
  v_produto uuid;
  v_fornecedor uuid;
  v_resultado jsonb;
begin
  select * into v from public.importacoes where id = p_id;
  if not found then
    raise exception 'Importacao nao encontrada.' using errcode = 'P0002';
  end if;
  if v.status <> 'validada' then
    raise exception 'Importacao ja %: nada foi gravado.', v.status using errcode = 'P0001';
  end if;
  -- Trava a previa: duas confirmacoes simultaneas nao gravam duas vezes.
  select * into v from public.importacoes where id = p_id and status = 'validada' for update;
  if not found then
    raise exception 'Importacao ja processada: nada foi gravado.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.importacoes where modelo = v.modelo and hash_arquivo = v.hash_arquivo and status = 'confirmada') then
    raise exception 'Este arquivo ja foi importado para este modelo: nada foi gravado.' using errcode = 'P0001';
  end if;
  if v.erros > 0 then
    raise exception 'A previa tem linhas com erro: corrija o arquivo e valide de novo.' using errcode = 'P0001';
  end if;

  for l in select value from jsonb_array_elements(v.linhas) loop
    continue when l ->> 'acao' <> 'novo';
    d := l -> 'dados';
    v_produto := null;
    v_fornecedor := null;
    if d ? 'produto_codigo' then
      select id into v_produto from public.produtos where codigo = d ->> 'produto_codigo';
      if v_produto is null then
        raise exception 'Linha %: bateria % nao encontrada.', l ->> 'linha', d ->> 'produto_codigo' using errcode = 'P0001';
      end if;
    end if;
    if nullif(d ->> 'fornecedor_codigo', '') is not null then
      select id into v_fornecedor from public.fornecedores where codigo = d ->> 'fornecedor_codigo';
      if v_fornecedor is null then
        raise exception 'Linha %: fornecedor % nao encontrado.', l ->> 'linha', d ->> 'fornecedor_codigo' using errcode = 'P0001';
      end if;
    end if;

    -- Registro criado por outra pessoa entre a previa e a confirmacao: nao e sobrescrito.
    if (v.modelo = 'fornecedores' and exists (select 1 from public.fornecedores where codigo = d ->> 'codigo'))
       or (v.modelo = 'produtos' and exists (select 1 from public.produtos where codigo = d ->> 'codigo'))
       or (v.modelo = 'custos_aquisicao' and exists (select 1 from public.custos_aquisicao where produto_id = v_produto and vigencia_inicio = (d ->> 'vigencia_inicio')::date))
       or (v.modelo = 'custos_reposicao' and exists (select 1 from public.custos_reposicao where produto_id = v_produto and vigencia_inicio = (d ->> 'vigencia_inicio')::date)) then
      v_ja_existiam := v_ja_existiam + 1;
      continue;
    end if;

    case v.modelo
      when 'fornecedores' then
        insert into public.fornecedores (codigo, nome, contato, observacoes, importacao_id)
        values (d ->> 'codigo', d ->> 'nome', nullif(d ->> 'contato', ''), nullif(d ->> 'observacoes', ''), v.id);
      when 'produtos' then
        insert into public.produtos (codigo, marca, modelo, descricao, categoria, capacidade_ah, tecnologia, fornecedor_id, importacao_id)
        values (d ->> 'codigo', d ->> 'marca', d ->> 'modelo', nullif(d ->> 'descricao', ''), d ->> 'categoria',
                (d ->> 'capacidade_ah')::numeric, nullif(d ->> 'tecnologia', ''), v_fornecedor, v.id);
      when 'custos_aquisicao' then
        insert into public.custos_aquisicao (
          produto_id, fornecedor_id, vigencia_inicio, custo_unitario, valor_mercadoria, frete, seguro, tributos_nao_recuperaveis,
          outras_despesas_aquisicao, desconto_fornecedor, bonificacao, creditos_recuperaveis,
          status_dado, origem, data_referencia, responsavel, observacoes, importacao_id
        ) values (
          v_produto, v_fornecedor, (d ->> 'vigencia_inicio')::date, (d ->> 'custo_unitario')::numeric,
          (d ->> 'valor_mercadoria')::numeric, (d ->> 'frete')::numeric, (d ->> 'seguro')::numeric, (d ->> 'tributos_nao_recuperaveis')::numeric,
          (d ->> 'outras_despesas_aquisicao')::numeric, (d ->> 'desconto_fornecedor')::numeric, (d ->> 'bonificacao')::numeric, (d ->> 'creditos_recuperaveis')::numeric,
          (d ->> 'status_dado')::public.status_dado, d ->> 'origem', (d ->> 'data_referencia')::date, d ->> 'responsavel', nullif(d ->> 'observacoes', ''), v.id
        );
      when 'custos_reposicao' then
        insert into public.custos_reposicao (produto_id, fornecedor_id, vigencia_inicio, custo_unitario, status_dado, origem, data_referencia, responsavel, observacoes, importacao_id)
        values (v_produto, v_fornecedor, (d ->> 'vigencia_inicio')::date, (d ->> 'custo_unitario')::numeric,
                (d ->> 'status_dado')::public.status_dado, d ->> 'origem', (d ->> 'data_referencia')::date, d ->> 'responsavel', nullif(d ->> 'observacoes', ''), v.id);
      when 'precos_tabela' then
        insert into public.precos_tabela (produto_id, preco, vigencia_inicio, vigencia_fim, status_dado, origem, data_referencia, responsavel, observacoes, importacao_id)
        values (v_produto, (d ->> 'preco')::numeric, (d ->> 'vigencia_inicio')::date, (d ->> 'vigencia_fim')::date,
                (d ->> 'status_dado')::public.status_dado, d ->> 'origem', (d ->> 'data_referencia')::date, d ->> 'responsavel', nullif(d ->> 'observacoes', ''), v.id);
      when 'despesas_fixas' then
        insert into public.despesas_fixas (categoria, valor_mensal, eh_financeira, vigencia_inicio, vigencia_fim, status_dado, origem, data_referencia, responsavel, observacoes, importacao_id)
        values (d ->> 'categoria', (d ->> 'valor_mensal')::numeric, (d ->> 'eh_financeira')::boolean, (d ->> 'vigencia_inicio')::date, (d ->> 'vigencia_fim')::date,
                (d ->> 'status_dado')::public.status_dado, d ->> 'origem', (d ->> 'data_referencia')::date, d ->> 'responsavel', nullif(d ->> 'observacoes', ''), v.id);
      when 'despesas_variaveis' then
        insert into public.despesas_variaveis (nome, taxa, vigencia_inicio, vigencia_fim, status_dado, origem, data_referencia, responsavel, observacoes, importacao_id)
        values (d ->> 'nome', (d ->> 'taxa')::numeric, (d ->> 'vigencia_inicio')::date, (d ->> 'vigencia_fim')::date,
                (d ->> 'status_dado')::public.status_dado, d ->> 'origem', (d ->> 'data_referencia')::date, d ->> 'responsavel', nullif(d ->> 'observacoes', ''), v.id);
      when 'despesas_variaveis_unitarias' then
        insert into public.despesas_variaveis_unitarias (nome, natureza, valor_unitario, vigencia_inicio, vigencia_fim, status_dado, origem, data_referencia, responsavel, observacoes, importacao_id)
        values (d ->> 'nome', 'operacional', (d ->> 'valor_unitario')::numeric, (d ->> 'vigencia_inicio')::date, (d ->> 'vigencia_fim')::date,
                (d ->> 'status_dado')::public.status_dado, d ->> 'origem', (d ->> 'data_referencia')::date, d ->> 'responsavel', nullif(d ->> 'observacoes', ''), v.id);
      when 'tributos_venda' then
        insert into public.tributos_venda (nome, taxa, vigencia_inicio, vigencia_fim, status_dado, origem, data_referencia, responsavel, observacoes, importacao_id)
        values (d ->> 'nome', (d ->> 'taxa')::numeric, (d ->> 'vigencia_inicio')::date, (d ->> 'vigencia_fim')::date,
                (d ->> 'status_dado')::public.status_dado, d ->> 'origem', (d ->> 'data_referencia')::date, d ->> 'responsavel', nullif(d ->> 'observacoes', ''), v.id);
    end case;
    v_gravados := v_gravados + 1;
  end loop;

  v_resultado := jsonb_build_object('gravados', v_gravados, 'jaExistiam', v_ja_existiam, 'existentesNaPrevia', v.existentes);
  update public.importacoes set status = 'confirmada', confirmado_em = now(), resultado = v_resultado where id = p_id;
  return v_resultado;
end;
$$;

comment on function public.confirmar_importacao(uuid) is
  'Fase 12.1: grava numa transacao as linhas novas de uma previa validada. Existentes nunca sao sobrescritos; um erro desfaz tudo.';

revoke execute on function public.confirmar_importacao(uuid) from public, anon;
grant execute on function public.confirmar_importacao(uuid) to authenticated;
