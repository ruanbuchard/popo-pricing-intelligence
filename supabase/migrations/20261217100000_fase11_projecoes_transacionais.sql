-- Fase 11 (F10-R01): cadastro de projecoes pela interface com consistencia
-- transacional entre cabecalho, produtos e modalidades de recebimento.
--
-- Migration aditiva: so cria funcoes. Nenhuma tabela, coluna ou regra
-- existente e alterada ou removida.
--
-- As funcoes sao SECURITY INVOKER: rodam com as permissoes de quem chama,
-- entao as politicas de RLS das tabelas continuam valendo (so Administrador
-- e Gestor gravam). Cada chamada e uma unica transacao: se qualquer item ou
-- modalidade for recusado, nada e gravado. A auditoria continua a cargo dos
-- gatilhos das tabelas.

create or replace function public.salvar_projecao(p_cabecalho jsonb, p_itens jsonb, p_modalidades jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := nullif(p_cabecalho ->> 'id', '')::uuid;
  v_modo text;
  v_soma numeric;
begin
  if jsonb_typeof(coalesce(p_itens, '[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(p_modalidades, '[]'::jsonb)) <> 'array' then
    raise exception 'Itens e modalidades precisam ser listas.' using errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.projecoes_resultado (
      codigo, nome, competencia, modo,
      receita_bruta, descontos, tributos, cmv, despesas_variaveis, taxas_financeiras, despesas_fixas,
      status_dado, origem, data_referencia, responsavel, observacoes
    ) values (
      p_cabecalho ->> 'codigo', p_cabecalho ->> 'nome', (p_cabecalho ->> 'competencia')::date, p_cabecalho ->> 'modo',
      (p_cabecalho ->> 'receita_bruta')::numeric, (p_cabecalho ->> 'descontos')::numeric, (p_cabecalho ->> 'tributos')::numeric,
      (p_cabecalho ->> 'cmv')::numeric, (p_cabecalho ->> 'despesas_variaveis')::numeric, (p_cabecalho ->> 'taxas_financeiras')::numeric,
      (p_cabecalho ->> 'despesas_fixas')::numeric,
      (p_cabecalho ->> 'status_dado')::public.status_dado, p_cabecalho ->> 'origem', (p_cabecalho ->> 'data_referencia')::date,
      p_cabecalho ->> 'responsavel', nullif(p_cabecalho ->> 'observacoes', '')
    )
    returning id, modo into v_id, v_modo;
  else
    update public.projecoes_resultado set
      nome = p_cabecalho ->> 'nome',
      receita_bruta = (p_cabecalho ->> 'receita_bruta')::numeric,
      descontos = (p_cabecalho ->> 'descontos')::numeric,
      tributos = (p_cabecalho ->> 'tributos')::numeric,
      cmv = (p_cabecalho ->> 'cmv')::numeric,
      despesas_variaveis = (p_cabecalho ->> 'despesas_variaveis')::numeric,
      taxas_financeiras = (p_cabecalho ->> 'taxas_financeiras')::numeric,
      despesas_fixas = (p_cabecalho ->> 'despesas_fixas')::numeric,
      status_dado = (p_cabecalho ->> 'status_dado')::public.status_dado,
      origem = p_cabecalho ->> 'origem',
      data_referencia = (p_cabecalho ->> 'data_referencia')::date,
      responsavel = p_cabecalho ->> 'responsavel',
      observacoes = nullif(p_cabecalho ->> 'observacoes', '')
    where id = v_id
    returning modo into v_modo;
    if v_modo is null then
      raise exception 'Projecao nao encontrada ou sem permissao para alterar.' using errcode = 'P0001';
    end if;
  end if;

  if v_modo = 'consolidado' then
    if jsonb_array_length(coalesce(p_itens, '[]'::jsonb)) > 0 or jsonb_array_length(coalesce(p_modalidades, '[]'::jsonb)) > 0 then
      raise exception 'Projecao agregada nao recebe produtos nem modalidades.' using errcode = 'P0001';
    end if;
    return v_id;
  end if;

  -- Composicao: a lista enviada substitui a anterior por inteiro.
  select coalesce(sum((m ->> 'participacao')::numeric), 0) into v_soma from jsonb_array_elements(coalesce(p_modalidades, '[]'::jsonb)) m;
  if jsonb_array_length(coalesce(p_modalidades, '[]'::jsonb)) > 0 and v_soma <> 1 then
    raise exception 'As participacoes das modalidades somam % por cento; precisam somar 100 por cento.', round(v_soma * 100, 4) using errcode = 'P0001';
  end if;

  delete from public.projecao_itens where projecao_id = v_id;
  delete from public.projecao_modalidades where projecao_id = v_id;

  insert into public.projecao_itens (projecao_id, produto_id, quantidade, preco_venda, desconto, custo_unitario)
  select v_id, (i ->> 'produto_id')::uuid, (i ->> 'quantidade')::numeric, (i ->> 'preco_venda')::numeric,
         coalesce((i ->> 'desconto')::numeric, 0), (i ->> 'custo_unitario')::numeric
  from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) i;

  insert into public.projecao_modalidades (projecao_id, condicao_codigo, participacao)
  select v_id, m ->> 'condicao_codigo', (m ->> 'participacao')::numeric
  from jsonb_array_elements(coalesce(p_modalidades, '[]'::jsonb)) m;

  return v_id;
end;
$$;
comment on function public.salvar_projecao(jsonb, jsonb, jsonb) is
  'Fase 11 (F10-R01): grava cabecalho, produtos e modalidades de uma projecao em uma unica transacao. Respeita RLS (security invoker).';

create or replace function public.duplicar_projecao(p_origem uuid, p_codigo text, p_nome text, p_competencia date)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.projecoes_resultado (
    codigo, nome, competencia, modo,
    receita_bruta, descontos, tributos, cmv, despesas_variaveis, taxas_financeiras, despesas_fixas,
    status_dado, origem, data_referencia, responsavel, observacoes
  )
  select p_codigo, p_nome, p_competencia, modo,
         receita_bruta, descontos, tributos, cmv, despesas_variaveis, taxas_financeiras, despesas_fixas,
         status_dado, origem, data_referencia, responsavel,
         left(concat_ws(' ', observacoes, '(Cenario duplicado de ' || codigo || '.)'), 1000)
  from public.projecoes_resultado where id = p_origem
  returning id into v_id;
  if v_id is null then
    raise exception 'Projecao de origem nao encontrada ou sem permissao.' using errcode = 'P0001';
  end if;

  insert into public.projecao_itens (projecao_id, produto_id, quantidade, preco_venda, desconto, custo_unitario, observacoes)
  select v_id, produto_id, quantidade, preco_venda, desconto, custo_unitario, observacoes
  from public.projecao_itens where projecao_id = p_origem;

  insert into public.projecao_modalidades (projecao_id, condicao_codigo, participacao)
  select v_id, condicao_codigo, participacao
  from public.projecao_modalidades where projecao_id = p_origem;

  return v_id;
end;
$$;
comment on function public.duplicar_projecao(uuid, text, text, date) is
  'Fase 11 (F10-R01): duplica uma projecao (cabecalho, produtos e modalidades) como novo cenario, em uma unica transacao. Respeita RLS.';

revoke all on function public.salvar_projecao(jsonb, jsonb, jsonb) from public, anon;
revoke all on function public.duplicar_projecao(uuid, text, text, date) from public, anon;
grant execute on function public.salvar_projecao(jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.duplicar_projecao(uuid, text, text, date) to authenticated;
