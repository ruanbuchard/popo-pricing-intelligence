-- Fase 06 (secao 10): projecao comercial do Vendedor.
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000006a1', 'gestor6@demo.local'),
  ('00000000-0000-0000-0000-0000000006a2', 'vendedor6@demo.local'),
  ('00000000-0000-0000-0000-0000000006a3', 'vendedorinativo6@demo.local'),
  ('00000000-0000-0000-0000-0000000006a4', 'semperfil6@demo.local');
insert into public.perfis (usuario_id, nome, papel, ativo) values
  ('00000000-0000-0000-0000-0000000006a1', 'Gestor', 'gestor', true),
  ('00000000-0000-0000-0000-0000000006a2', 'Vendedor', 'vendedor', true),
  ('00000000-0000-0000-0000-0000000006a3', 'Vendedor inativo', 'vendedor', false);

-- Dados ficticios (como postgres, antes de trocar de papel).
insert into public.categorias_devolucao (id, codigo, nome) values ('00000000-0000-0000-0000-0000000006c1', 'T6', 'Teste 6');
insert into public.produtos (id, codigo, marca, modelo, categoria, capacidade_ah, categoria_devolucao_id, ativo) values
  ('00000000-0000-0000-0000-0000000006b1', 'T6-ATIVA', 'Teste', 'Ativa', 'automotiva', 60, '00000000-0000-0000-0000-0000000006c1', true),
  ('00000000-0000-0000-0000-0000000006b2', 'T6-INATIVA', 'Teste', 'Inativa', 'automotiva', 60, '00000000-0000-0000-0000-0000000006c1', false);
insert into public.custos_aquisicao (produto_id, vigencia_inicio, custo_unitario, status_dado, origem, data_referencia, responsavel) values
  ('00000000-0000-0000-0000-0000000006b1', '2026-01-01', 351.2345, 'ficticia', 'Teste', '2026-01-01', 'Teste');
insert into public.precos_tabela (produto_id, preco, vigencia_inicio, vigencia_fim, status_dado, origem, data_referencia, responsavel) values
  ('00000000-0000-0000-0000-0000000006b1', 480, '2026-01-01', '2026-06-30', 'ficticia', 'Teste', '2026-01-01', 'Teste'),
  ('00000000-0000-0000-0000-0000000006b1', 510, '2026-07-01', null, 'ficticia', 'Teste', '2026-07-01', 'Teste');
insert into public.regras_bateria_usada (categoria_devolucao_id, adicional_sem_devolucao, beneficio_liquido, percentual_despesas_adicional, vigencia_inicio, status_dado, origem, data_referencia, responsavel) values
  ('00000000-0000-0000-0000-0000000006c1', 66, 77.7777, 0.15, '2026-01-01', 'ficticia', 'Teste', '2026-01-01', 'Teste');

-- ------------------------------------------------------------- estrutura
select ok((select prosecdef from pg_proc where oid = 'public.comercial_produtos(date)'::regprocedure), 'comercial_produtos e SECURITY DEFINER');
select is((select proconfig from pg_proc where oid = 'public.comercial_produtos(date)'::regprocedure), array['search_path=""'], 'comercial_produtos com search_path vazio');
select is((select proconfig from pg_proc where oid = 'public.comercial_politica(date)'::regprocedure), array['search_path=""'], 'comercial_politica com search_path vazio');
select is((select proconfig from pg_proc where oid = 'public.comercial_condicoes(date)'::regprocedure), array['search_path=""'], 'comercial_condicoes com search_path vazio');
select ok(not has_function_privilege('anon', 'public.comercial_produtos(date)', 'execute'), 'anon nao executa comercial_produtos');
select ok(not has_function_privilege('anon', 'public.comercial_condicoes(date)', 'execute'), 'anon nao executa comercial_condicoes');
select ok(not has_function_privilege('anon', 'public.comercial_politica(date)', 'execute'), 'anon nao executa comercial_politica');
select is(
  (select string_agg(a, ',' order by a) from pg_proc p, unnest(p.proargnames) a where p.oid = 'public.comercial_produtos(date)'::regprocedure and a !~ '^p_'),
  'adicional_sem_devolucao,capacidade_ah,categoria,codigo,descricao,id,marca,modelo,preco_tabela,status_adicional,status_preco',
  'comercial_produtos nao devolve custo, margem, despesa ou beneficio'
);
select is(
  (select string_agg(a, ',' order by a) from pg_proc p, unnest(p.proargnames) a where p.oid = 'public.comercial_condicoes(date)'::regprocedure and a !~ '^p_'),
  'codigo,modalidade,nome,parcelas',
  'comercial_condicoes nao devolve a taxa'
);
select is(
  (select string_agg(a, ',' order by a) from pg_proc p, unnest(p.proargnames) a where p.oid = 'public.comercial_politica(date)'::regprocedure and a !~ '^p_'),
  'desconto_maximo_vendedor,status_politica',
  'comercial_politica nao devolve a margem desejada'
);
select ok(
  (select prosrc from pg_proc where oid = 'public.comercial_produtos(date)'::regprocedure) !~* '(execute|insert|update|delete|custo|beneficio)',
  'comercial_produtos sem SQL dinamico, escrita, custo ou beneficio'
);

-- ------------------------------------------------------------- Vendedor ativo
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006a2","role":"authenticated"}', true);

select is(
  (select preco_tabela from public.comercial_produtos('2026-03-01') where codigo = 'T6-ATIVA'),
  '480.0000', 'Vendedor ve o preco vigente em marco'
);
select is(
  (select preco_tabela from public.comercial_produtos('2026-12-14') where codigo = 'T6-ATIVA'),
  '510.0000', 'Vendedor ve o preco vigente em dezembro'
);
select is(
  (select adicional_sem_devolucao from public.comercial_produtos('2026-12-14') where codigo = 'T6-ATIVA'),
  '66.0000', 'Vendedor ve o adicional sem devolucao'
);
select is(
  (select count(*)::int from public.comercial_produtos('2026-12-14') where codigo = 'T6-INATIVA'),
  0, 'Produto inativo nao aparece para o Vendedor'
);
select is((select count(*)::int from public.custos_aquisicao), 0, 'RLS: Vendedor continua sem ler custos_aquisicao diretamente');
select is((select count(*)::int from public.regras_bateria_usada), 0, 'RLS: Vendedor continua sem ler regras_bateria_usada diretamente');
select is((select count(*)::int from public.politicas_preco), 0, 'RLS: Vendedor continua sem ler politicas_preco diretamente');

-- ------------------------------------------------------------- Vendedor inativo e sem perfil
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006a3","role":"authenticated"}', true);
select throws_ok($$select * from public.comercial_produtos('2026-12-14')$$, '42501', 'Acesso negado', 'Vendedor inativo nao consulta a projecao');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006a4","role":"authenticated"}', true);
select throws_ok($$select * from public.comercial_condicoes('2026-12-14')$$, '42501', 'Acesso negado', 'Usuario sem perfil nao consulta as condicoes');

-- ------------------------------------------------------------- Gestor tambem usa
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000006a1","role":"authenticated"}', true);
select is(
  (select preco_tabela from public.comercial_produtos('2026-12-14') where codigo = 'T6-ATIVA'),
  '510.0000', 'Gestor tambem consulta a projecao'
);

-- ------------------------------------------------------------- anon
reset role;
set local role anon;
select throws_ok($$select * from public.comercial_produtos('2026-12-14')$$, '42501', null, 'Visitante sem login nao executa a projecao');

select * from finish();
rollback;
