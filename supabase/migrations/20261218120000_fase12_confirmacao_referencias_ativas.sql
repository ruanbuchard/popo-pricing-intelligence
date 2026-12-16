-- Fase 12.1 (verificacoes finais, F12-R01): a confirmacao passa a exigir que a
-- bateria e o fornecedor referenciados continuem ATIVOS. Antes, um cadastro
-- inativado entre a previa e a confirmacao ainda recebia o registro importado.
-- Seguranca: so a propria funcao pode marcar uma importacao como confirmada.
-- Antes, um gestor poderia, pela API, mudar o status da previa para
-- "confirmada" sem gravar nada (historico falso e bloqueio do arquivo).
-- Substitui a funcao (mesma assinatura e permissoes) e acrescenta um gatilho;
-- nenhuma tabela, coluna ou dado e alterado. A migration anterior nao foi modificada.

create or replace function private.exigir_confirmacao_pela_funcao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'confirmada' and old.status is distinct from 'confirmada'
     and coalesce(current_setting('popo.importacao_confirmando', true), '') <> new.id::text then
    raise exception 'Uma importacao so e confirmada pela gravacao controlada (confirmar_importacao).' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger importacoes_confirmacao_controlada before update on public.importacoes
for each row execute function private.exigir_confirmacao_pela_funcao();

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
      select id into v_produto from public.produtos where codigo = d ->> 'produto_codigo' and ativo;
      if v_produto is null then
        raise exception 'Linha %: bateria % nao encontrada ou inativa.', l ->> 'linha', d ->> 'produto_codigo' using errcode = 'P0001';
      end if;
    end if;
    if nullif(d ->> 'fornecedor_codigo', '') is not null then
      select id into v_fornecedor from public.fornecedores where codigo = d ->> 'fornecedor_codigo' and ativo;
      if v_fornecedor is null then
        raise exception 'Linha %: fornecedor % nao encontrado ou inativo.', l ->> 'linha', d ->> 'fornecedor_codigo' using errcode = 'P0001';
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
  perform set_config('popo.importacao_confirmando', p_id::text, true);
  update public.importacoes set status = 'confirmada', confirmado_em = now(), resultado = v_resultado where id = p_id;
  return v_resultado;
end;
$$;

comment on function public.confirmar_importacao(uuid) is
  'Fase 12.1: grava numa transacao as linhas novas de uma previa validada. Existentes nunca sao sobrescritos; um erro desfaz tudo.';

revoke execute on function public.confirmar_importacao(uuid) from public, anon;
grant execute on function public.confirmar_importacao(uuid) to authenticated;
