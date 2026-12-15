-- Fase 10: custo efetivo detalhado, despesas variaveis unitarias e projecoes de resultado.
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000010a1', 'gestor10@demo.local'),
  ('00000000-0000-0000-0000-0000000010a2', 'vendedor10@demo.local');
insert into public.perfis (usuario_id, nome, papel, ativo) values
  ('00000000-0000-0000-0000-0000000010a1', 'Gestor', 'gestor', true),
  ('00000000-0000-0000-0000-0000000010a2', 'Vendedor', 'vendedor', true);
insert into public.produtos (id, codigo, marca, modelo, categoria, capacidade_ah)
values ('00000000-0000-0000-0000-00000010a001', 'BAT-F10', 'Marca', 'F10', 'automotiva', 60);

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and rowsecurity
     and tablename in ('despesas_variaveis_unitarias', 'projecoes_resultado', 'projecao_itens', 'projecao_modalidades')),
  4, 'RLS ligado nas 4 tabelas novas da Fase 10');

select is(
  (select count(*)::int from information_schema.role_table_grants
   where grantee = 'anon' and table_schema = 'public'
     and table_name in ('despesas_variaveis_unitarias', 'projecoes_resultado', 'projecao_itens', 'projecao_modalidades')),
  0, 'Visitante sem login (anon) nao tem permissao nas tabelas novas');

-- ---------------------------------------------------------------- Gestor
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000010a1","role":"authenticated"}', true);

select lives_ok($$
  insert into public.custos_aquisicao (produto_id, vigencia_inicio, custo_unitario, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000010a001', '2026-01-01', 340, 'ficticia', 'Teste', '2026-01-01', 'Gestor');
$$, 'Custo consolidado continua permitido, sem componentes');

select lives_ok($$
  insert into public.custos_aquisicao (produto_id, vigencia_inicio, custo_unitario, valor_mercadoria, frete,
    tributos_nao_recuperaveis, outras_despesas_aquisicao, desconto_fornecedor, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000010a001', '2026-02-01', 355, 350, 8, 5, 2, 10, 'ficticia', 'Teste', '2026-02-01', 'Gestor');
$$, 'Custo detalhado: 350 + 8 + 5 + 2 - 10 = 355');

select throws_ok($$
  insert into public.custos_aquisicao (produto_id, vigencia_inicio, custo_unitario, valor_mercadoria, frete, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000010a001', '2026-03-01', 400, 350, 8, 'ficticia', 'Teste', '2026-03-01', 'Gestor');
$$, '23514', null, 'Custo que nao bate com a soma dos componentes e recusado');

select throws_ok($$
  insert into public.custos_aquisicao (produto_id, vigencia_inicio, custo_unitario, frete, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000010a001', '2026-04-01', 358, 8, 'ficticia', 'Teste', '2026-04-01', 'Gestor');
$$, '23514', null, 'Componente sem o valor da mercadoria e recusado');

select lives_ok($$
  insert into public.despesas_variaveis_unitarias (nome, valor_unitario, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Embalagem', 2.50, '2026-01-01', 'ficticia', 'Teste', '2026-01-01', 'Gestor');
$$, 'Gestor cadastra despesa variavel em reais por unidade');

select throws_ok($$
  insert into public.despesas_variaveis_unitarias (nome, valor_unitario, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Embalagem', 3, '2026-06-01', 'ficticia', 'Teste', '2026-06-01', 'Gestor');
$$, '23P01', null, 'Vigencias da mesma despesa nao se sobrepoem');

select throws_ok($$
  insert into public.despesas_variaveis_unitarias (nome, valor_unitario, natureza, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Taxa cartao', 1, 'financeira', '2026-01-01', 'ficticia', 'Teste', '2026-01-01', 'Gestor');
$$, '23514', null, 'Despesa unitaria financeira e recusada (taxas ficam nas modalidades)');

select lives_ok($$
  insert into public.projecoes_resultado (id, codigo, nome, competencia, modo, receita_bruta, descontos, tributos, cmv,
    despesas_variaveis, taxas_financeiras, despesas_fixas, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-0000001a0001', 'REF-T', 'Referencia', '2027-01-01', 'consolidado',
    200000, 0, 20000, 119000, 6000, 5000, 30000, 'ficticia', 'Teste', '2026-12-15', 'Gestor');
  insert into public.projecoes_resultado (id, codigo, nome, competencia, modo, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-0000001a0002', 'MIX-T', 'Composicao', '2027-01-01', 'composicao',
    'ficticia', 'Teste', '2026-12-15', 'Gestor');
$$, 'Gestor cria projecao consolidada e por composicao');

select throws_ok($$
  insert into public.projecoes_resultado (codigo, nome, competencia, modo, receita_bruta, status_dado, origem, data_referencia, responsavel)
  values ('MIX-X', 'Mistura', '2027-01-01', 'composicao', 1000, 'ficticia', 'Teste', '2026-12-15', 'Gestor');
$$, '23514', null, 'Composicao nao aceita valores agregados (fontes separadas)');

select throws_ok($$
  insert into public.projecoes_resultado (codigo, nome, competencia, modo, status_dado, origem, data_referencia, responsavel)
  values ('DIA-X', 'Dia errado', '2027-01-15', 'consolidado', 'ficticia', 'Teste', '2026-12-15', 'Gestor');
$$, '23514', null, 'Competencia precisa ser o primeiro dia do mes');

select throws_ok($$
  update public.projecoes_resultado set modo = 'composicao' where codigo = 'REF-T'
$$, null, null, 'Modo da projecao nao pode ser trocado depois de criado');

select lives_ok($$
  update public.projecoes_resultado set despesas_fixas = 32000 where codigo = 'REF-T'
$$, 'Valores agregados da projecao consolidada podem ser ajustados');

select lives_ok($$
  insert into public.projecao_itens (projecao_id, produto_id, quantidade, desconto)
  values ('00000000-0000-0000-0000-0000001a0002', '00000000-0000-0000-0000-00000010a001', 100, 0.05);
  insert into public.projecao_modalidades (projecao_id, condicao_codigo, participacao)
  values ('00000000-0000-0000-0000-0000001a0002', 'PIX', 1);
$$, 'Itens e modalidades na projecao por composicao');

select throws_ok($$
  insert into public.projecao_itens (projecao_id, produto_id, quantidade)
  values ('00000000-0000-0000-0000-0000001a0001', '00000000-0000-0000-0000-00000010a001', 10);
$$, 'P0001', null, 'Projecao consolidada nao recebe itens');

reset role;
select is(
  (select count(*)::int from public.log_auditoria where tabela = 'projecoes_resultado'
     and registro_id in ('00000000-0000-0000-0000-0000001a0001', '00000000-0000-0000-0000-0000001a0002')),
  3, 'Criacao e alteracao das projecoes ficam na auditoria');

-- ---------------------------------------------------------------- Vendedor
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000010a2","role":"authenticated"}', true);

select is((select count(*)::int from public.projecoes_resultado), 0, 'Vendedor nao le projecoes');
select is((select count(*)::int from public.despesas_variaveis_unitarias), 0, 'Vendedor nao le despesas unitarias');
select throws_ok($$
  insert into public.projecoes_resultado (codigo, nome, competencia, modo, status_dado, origem, data_referencia, responsavel)
  values ('VEN-X', 'Vendedor', '2027-01-01', 'consolidado', 'ficticia', 'Teste', '2026-12-15', 'Vendedor');
$$, '42501', null, 'Vendedor nao cria projecoes');

select * from finish();
rollback;
