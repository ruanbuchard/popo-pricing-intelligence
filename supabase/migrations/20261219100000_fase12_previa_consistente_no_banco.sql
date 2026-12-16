-- Fase 12.4 (segurança residual da importação): a prévia é conferida também no banco.
--
-- A tela valida o arquivo no servidor da aplicação, mas um Gestor autenticado pode
-- criar uma linha em public.importacoes direto pela API. As restrições de cada
-- cadastro já recusam valores inválidos na confirmação; este gatilho garante, além
-- disso, que a prévia é coerente consigo mesma e que os números chegam no formato
-- que o servidor produz (texto decimal simples, sem expoente, NaN ou Infinity, e
-- sem casas além das aceitas, que o banco arredondaria em silêncio).
--
-- Migration aditiva: cria uma função e um gatilho. Nenhum dado é alterado.

create or replace function private.validar_previa_importacao()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  e jsonb;
  d jsonb;
  k text;
  v_novos integer := 0;
  v_existentes integer := 0;
  v_erros integer := 0;
  v_dados integer := 0;
  moedas constant text[] := array['custo_unitario', 'valor_mercadoria', 'frete', 'seguro', 'tributos_nao_recuperaveis',
    'outras_despesas_aquisicao', 'desconto_fornecedor', 'bonificacao', 'creditos_recuperaveis', 'preco', 'valor_mensal', 'valor_unitario'];
  datas constant text[] := array['vigencia_inicio', 'vigencia_fim', 'data_referencia'];
begin
  for e in select value from jsonb_array_elements(new.linhas) loop
    if jsonb_typeof(e) <> 'object' or coalesce(e ->> 'linha', '') !~ '^[0-9]{1,7}$'
       or coalesce(e ->> 'acao', '') not in ('novo', 'existente', 'erro', 'exemplo') then
      raise exception 'Previa de importacao com linha fora do formato do servidor.' using errcode = '23514';
    end if;
    case e ->> 'acao'
      when 'novo' then v_novos := v_novos + 1;
      when 'existente' then v_existentes := v_existentes + 1;
      when 'erro' then v_erros := v_erros + 1;
      else null;
    end case;
    if e ->> 'acao' <> 'exemplo' then v_dados := v_dados + 1; end if;

    continue when e ->> 'acao' <> 'novo';
    d := e -> 'dados';
    if jsonb_typeof(d) is distinct from 'object' then
      raise exception 'Linha %: registro novo sem dados.', e ->> 'linha' using errcode = '23514';
    end if;
    foreach k in array moedas loop
      if nullif(d ->> k, '') is not null and (d ->> k) !~ '^[0-9]{1,10}(\.[0-9]{1,4})?$' then
        raise exception 'Linha %: valor em reais (%) fora do formato aceito (ate 4 casas, sem expoente).', e ->> 'linha', k using errcode = '23514';
      end if;
    end loop;
    if nullif(d ->> 'taxa', '') is not null and (d ->> 'taxa') !~ '^0(\.[0-9]{1,6})?$' then
      raise exception 'Linha %: percentual fora do formato aceito (fracao menor que 1, ate 6 casas).', e ->> 'linha' using errcode = '23514';
    end if;
    if nullif(d ->> 'capacidade_ah', '') is not null and (d ->> 'capacidade_ah') !~ '^[0-9]{1,4}(\.[0-9])?$' then
      raise exception 'Linha %: capacidade fora do formato aceito (ate 1 casa).', e ->> 'linha' using errcode = '23514';
    end if;
    foreach k in array datas loop
      if nullif(d ->> k, '') is not null and (d ->> k) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
        raise exception 'Linha %: data (%) fora do formato AAAA-MM-DD.', e ->> 'linha', k using errcode = '23514';
      end if;
    end loop;
  end loop;

  if new.novos <> v_novos or new.existentes <> v_existentes or new.erros <> v_erros or new.total_linhas <> v_dados then
    raise exception 'Contagens da previa nao conferem com as linhas (novos %, existentes %, erros %, total %).', v_novos, v_existentes, v_erros, v_dados
      using errcode = '23514';
  end if;
  return new;
end;
$$;

comment on function private.validar_previa_importacao() is
  'Fase 12.4: confere no banco a coerencia da previa (contagens x linhas) e o formato dos numeros e datas das linhas novas.';

create trigger importacoes_previa_consistente before insert on public.importacoes
for each row execute function private.validar_previa_importacao();
