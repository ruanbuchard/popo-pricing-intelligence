-- Fase 06 (secao 10): projecao comercial para o Vendedor.
-- O Vendedor continua SEM acesso direto as tabelas financeiras (RLS da Fase 05).
-- Estas funcoes devolvem so o necessario para negociar: produto ativo, preco de
-- tabela vigente, adicional sem devolucao, limite de desconto e condicoes sem taxa.
-- Nunca devolvem custo, margem, despesa, tributo, taxa ou beneficio da bateria usada.
-- SECURITY DEFINER com search_path vazio, nomes qualificados, sem SQL dinamico e
-- sem escrita. Exigem usuario autenticado com perfil ativo (qualquer papel).

create function public.comercial_produtos(p_data date)
returns table (
  id uuid,
  codigo text,
  marca text,
  modelo text,
  descricao text,
  categoria text,
  capacidade_ah text,
  preco_tabela text,
  status_preco public.status_dado,
  adicional_sem_devolucao text,
  status_adicional public.status_dado
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select private.papel_atual()) is null then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  return query
    select
      p.id,
      p.codigo,
      p.marca,
      p.modelo,
      p.descricao,
      p.categoria,
      p.capacidade_ah::text,
      pt.preco::text,
      pt.status_dado,
      r.adicional_sem_devolucao::text,
      r.status_dado
    from public.produtos p
    left join lateral (
      select x.preco, x.status_dado
      from public.precos_tabela x
      where x.produto_id = p.id
        and x.vigencia_inicio <= p_data
        and (x.vigencia_fim is null or x.vigencia_fim >= p_data)
      order by x.vigencia_inicio desc
      limit 1
    ) pt on true
    left join lateral (
      select y.adicional_sem_devolucao, y.status_dado
      from public.regras_bateria_usada y
      where y.categoria_devolucao_id = p.categoria_devolucao_id
        and y.vigencia_inicio <= p_data
        and (y.vigencia_fim is null or y.vigencia_fim >= p_data)
      order by y.vigencia_inicio desc
      limit 1
    ) r on true
    where p.ativo
    order by p.codigo;
end;
$$;

create function public.comercial_politica(p_data date)
returns table (desconto_maximo_vendedor text, status_politica public.status_dado)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select private.papel_atual()) is null then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  return query
    select x.desconto_maximo_vendedor::text, x.status_dado
    from public.politicas_preco x
    where x.vigencia_inicio <= p_data
      and (x.vigencia_fim is null or x.vigencia_fim >= p_data)
    order by x.vigencia_inicio desc
    limit 1;
end;
$$;

create function public.comercial_condicoes(p_data date)
returns table (codigo text, nome text, modalidade text, parcelas integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select private.papel_atual()) is null then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  return query
    select x.codigo, x.nome, x.modalidade, x.parcelas
    from public.condicoes_pagamento x
    where x.vigencia_inicio <= p_data
      and (x.vigencia_fim is null or x.vigencia_fim >= p_data)
    order by x.parcelas, x.codigo;
end;
$$;

revoke all on function public.comercial_produtos(date) from public, anon;
revoke all on function public.comercial_politica(date) from public, anon;
revoke all on function public.comercial_condicoes(date) from public, anon;
grant execute on function public.comercial_produtos(date) to authenticated;
grant execute on function public.comercial_politica(date) to authenticated;
grant execute on function public.comercial_condicoes(date) to authenticated;

comment on function public.comercial_produtos(date) is 'Fase 06: produtos ativos com preco de tabela e adicional vigentes. Sem custo, margem ou beneficio.';
comment on function public.comercial_politica(date) is 'Fase 06: so o limite de desconto do Vendedor vigente. Sem margem desejada.';
comment on function public.comercial_condicoes(date) is 'Fase 06: condicoes de pagamento vigentes, sem taxa.';
