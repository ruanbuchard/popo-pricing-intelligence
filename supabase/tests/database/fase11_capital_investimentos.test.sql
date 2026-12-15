-- Fase 11: capital operacional e investimentos (RLS, integridade e transacao).
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and rowsecurity
     and tablename in ('capital_operacional', 'investimentos', 'investimento_fluxos')),
  3, 'RLS ligado nas 3 tabelas da Fase 11');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000011b1', 'gestor-f11b@demo.local'),
  ('00000000-0000-0000-0000-0000000011b2', 'vendedor-f11b@demo.local');
insert into public.perfis (usuario_id, nome, papel) values
  ('00000000-0000-0000-0000-0000000011b1', 'Gestor F11B', 'gestor'),
  ('00000000-0000-0000-0000-0000000011b2', 'Vendedor F11B', 'vendedor');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000011b1","role":"authenticated"}', true);

select lives_ok($$
  insert into public.capital_operacional (segmento, competencia, momento, modo, estoque, contas_receber, disponibilidades, equipamentos,
    instalacoes, veiculos, outros_ativos, fornecedores, outros_passivos, criterio_avaliacao, status_dado, origem, data_referencia, responsavel)
  values ('teste-f11', '2031-01-01', 'referencia', 'detalhado', 200000, 40000, 30000, 50000, 30000, 60000, 0, 90000, 0,
    'Estoque ao custo médio', 'ficticia', 'Teste', '2031-01-31', 'Gestor');
$$, 'Gestor registra capital operacional detalhado');

select throws_ok($$
  insert into public.capital_operacional (segmento, competencia, momento, modo, capital_consolidado, estoque, criterio_avaliacao, status_dado, origem, data_referencia, responsavel)
  values ('teste-f11', '2031-02-01', 'referencia', 'consolidado', 300000, 1000, 'x de teste', 'ficticia', 'Teste', '2031-02-28', 'Gestor');
$$, '23514', null, 'Consolidado com componente detalhado é recusado (sem dupla contagem)');

select throws_ok($$
  insert into public.capital_operacional (segmento, competencia, momento, modo, estoque, criterio_avaliacao, status_dado, origem, data_referencia, responsavel)
  values ('teste-f11', '2031-03-01', 'referencia', 'detalhado', 1000, 'x de teste', 'ficticia', 'Teste', '2031-03-31', 'Gestor');
$$, '23514', null, 'Componente em branco exige qualidade pendente (ausente não vira zero)');

select throws_ok($$
  insert into public.capital_operacional (segmento, competencia, momento, modo, capital_consolidado, criterio_avaliacao, status_dado, origem, data_referencia, responsavel)
  values ('teste-f11', '2031-01-01', 'referencia', 'consolidado', 300000, 'x de teste', 'ficticia', 'Teste', '2031-01-31', 'Gestor');
$$, '23505', null, 'Uma posição ativa por segmento, mês e momento');

select throws_ok($$ update public.capital_operacional set competencia = '2031-05-01' where segmento = 'teste-f11' $$,
  'P0001', null, 'Mês e momento do capital não mudam depois de gravados');

select throws_ok($$ delete from public.capital_operacional where segmento = 'teste-f11' $$, '42501', null, 'Capital não é apagado: arquive');

select set_config('teste.inv', public.salvar_investimento(
  '{"codigo":"TST-INV-V","nome":"Variável F11","categoria":"marketing","investimento_inicial":"10000","data_inicio":"2031-01-01","horizonte":"2","periodicidade":"mensal","modo_fluxo":"variavel","tma":"0.10","tma_periodicidade":"mensal","status_dado":"ficticia","origem":"Teste","data_referencia":"2031-01-01","responsavel":"Gestor"}',
  '[{"periodo":1,"beneficio":"6000","custo":"0"},{"periodo":2,"beneficio":"6000","custo":"0"}]')::text, true) is not null as ok_inv \gset
select ok(:'ok_inv', 'Gestor cria investimento com fluxos por período');
select is((select count(*)::int from public.investimento_fluxos where investimento_id = current_setting('teste.inv')::uuid), 2, 'Fluxos gravados');

select throws_ok(format($$ select public.salvar_investimento(
  '{"id":"%s","nome":"Variável F11","categoria":"marketing","investimento_inicial":"10000","data_inicio":"2031-01-01","horizonte":"2","periodicidade":"mensal","tma":"0.10","status_dado":"ficticia","origem":"Teste","data_referencia":"2031-01-01","responsavel":"Gestor"}',
  '[{"periodo":1,"beneficio":"6000","custo":"0"},{"periodo":3,"beneficio":"6000","custo":"0"}]') $$, current_setting('teste.inv')),
  'P0001', null, 'Fluxo fora do horizonte é recusado');
select is((select count(*)::int from public.investimento_fluxos where investimento_id = current_setting('teste.inv')::uuid), 2, 'Recusa desfaz tudo (fluxos anteriores preservados)');

select throws_ok($$ select public.salvar_investimento(
  '{"codigo":"TST-INV-C","nome":"Constante F11","categoria":"tecnologia","investimento_inicial":"1000","data_inicio":"2031-01-01","horizonte":"2","periodicidade":"mensal","modo_fluxo":"constante","beneficio_constante":"600","custo_constante":"0","status_dado":"ficticia","origem":"Teste","data_referencia":"2031-01-01","responsavel":"Gestor"}',
  '[{"periodo":1,"beneficio":"1","custo":"0"}]') $$, 'P0001', null, 'Fluxo constante não recebe fluxos por período (sem preenchimento duplicado)');

select throws_ok($$ insert into public.investimentos (codigo, nome, categoria, data_inicio, horizonte, periodicidade, modo_fluxo, status_dado, origem, data_referencia, responsavel)
  values ('TST-INV-P', 'Sem valor', 'outros', '2031-01-01', 3, 'mensal', 'constante', 'ficticia', 'Teste', '2031-01-01', 'Gestor') $$,
  '23514', null, 'Investimento sem valores exige qualidade pendente');

select throws_ok($$ delete from public.investimentos where codigo = 'TST-INV-V' $$, '42501', null, 'Investimento não é apagado: arquive');

-- Vendedor não lê nem grava.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000011b2","role":"authenticated"}', true);
select is_empty($$ select 1 from public.investimentos union all select 1 from public.capital_operacional $$, 'Vendedor não vê investimentos nem capital');
select throws_ok($$ select public.salvar_investimento('{"codigo":"TST-INV-X","nome":"X de teste","categoria":"outros","data_inicio":"2031-01-01","horizonte":"1","periodicidade":"mensal","modo_fluxo":"constante","status_dado":"pendente","origem":"Teste","data_referencia":"2031-01-01","responsavel":"V"}', '[]') $$,
  '42501', null, 'Vendedor não cria investimento');
reset role;

select * from finish();
rollback;
