-- Fase 11 (F10-R01): cadastro de projecoes com consistencia transacional.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000011a1', 'gestor-f11@demo.local'),
  ('00000000-0000-0000-0000-0000000011a2', 'vendedor-f11@demo.local');
insert into public.perfis (usuario_id, nome, papel) values
  ('00000000-0000-0000-0000-0000000011a1', 'Gestor F11', 'gestor'),
  ('00000000-0000-0000-0000-0000000011a2', 'Vendedor F11', 'vendedor');
insert into public.fornecedores (id, codigo, nome) values ('00000000-0000-0000-0000-0000001100f1', 'TST-F11', 'Fornecedor F11');
insert into public.produtos (id, codigo, marca, modelo, categoria, capacidade_ah, fornecedor_id)
values ('00000000-0000-0000-0000-0000001100a1', 'TST-F11-A', 'Teste', 'A', 'automotiva', 60, '00000000-0000-0000-0000-0000001100f1'),
       ('00000000-0000-0000-0000-0000001100a2', 'TST-F11-B', 'Teste', 'B', 'automotiva', 70, '00000000-0000-0000-0000-0000001100f1');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000011a1","role":"authenticated"}', true);

select set_config('teste.id', public.salvar_projecao(
  '{"codigo":"TST-F11-MIX","nome":"Composição F11","competencia":"2031-03-01","modo":"composicao","status_dado":"ficticia","origem":"Teste","data_referencia":"2031-01-01","responsavel":"Gestor"}',
  '[{"produto_id":"00000000-0000-0000-0000-0000001100a1","quantidade":"10","desconto":"0.05"},{"produto_id":"00000000-0000-0000-0000-0000001100a2","quantidade":"5","preco_venda":"500"}]',
  '[{"condicao_codigo":"PIX","participacao":"0.6"},{"condicao_codigo":"CREDITO-3X","participacao":"0.4"}]'
)::text, true) is not null as criado \gset
select ok(:'criado', 'Gestor cria projeção por composição com produtos e modalidades');
select is((select count(*)::int from public.projecao_itens where projecao_id = current_setting('teste.id')::uuid), 2, 'Dois produtos gravados');
select is((select count(*)::int from public.projecao_modalidades where projecao_id = current_setting('teste.id')::uuid), 2, 'Duas modalidades gravadas');

-- Participações que não somam 100%: nada muda (transação única).
select throws_ok(
  format($$ select public.salvar_projecao('{"id":"%s","nome":"Composição F11","status_dado":"ficticia","origem":"Teste","data_referencia":"2031-01-01","responsavel":"Gestor"}',
    '[{"produto_id":"00000000-0000-0000-0000-0000001100a1","quantidade":"99"}]',
    '[{"condicao_codigo":"PIX","participacao":"0.5"},{"condicao_codigo":"DEBITO","participacao":"0.4"}]') $$, current_setting('teste.id')),
  'P0001', null, 'Participações que somam 90% são recusadas');
select is((select count(*)::int from public.projecao_itens where projecao_id = current_setting('teste.id')::uuid), 2, 'Recusa não apaga os produtos anteriores');
select is((select sum(quantidade) from public.projecao_itens where projecao_id = current_setting('teste.id')::uuid), 15.00::numeric, 'Recusa não altera as quantidades');

-- Item inválido (quantidade zero) também desfaz tudo.
select throws_ok(
  format($$ select public.salvar_projecao('{"id":"%s","nome":"Nome alterado","status_dado":"ficticia","origem":"Teste","data_referencia":"2031-01-01","responsavel":"Gestor"}',
    '[{"produto_id":"00000000-0000-0000-0000-0000001100a1","quantidade":"0"}]',
    '[{"condicao_codigo":"PIX","participacao":"1"}]') $$, current_setting('teste.id')),
  '23514', null, 'Quantidade zero é recusada');
select is((select nome from public.projecoes_resultado where id = current_setting('teste.id')::uuid), 'Composição F11', 'Cabeçalho não muda quando um item é recusado');

-- Edição válida substitui a composição.
select lives_ok(
  format($$ select public.salvar_projecao('{"id":"%s","nome":"Composição F11 revista","status_dado":"estimada","origem":"Teste","data_referencia":"2031-01-01","responsavel":"Gestor"}',
    '[{"produto_id":"00000000-0000-0000-0000-0000001100a1","quantidade":"12"}]',
    '[{"condicao_codigo":"PIX","participacao":"1"}]') $$, current_setting('teste.id')),
  'Edição válida substitui produtos e modalidades');

-- Duplicação de cenário.
select set_config('teste.dup', public.duplicar_projecao(current_setting('teste.id')::uuid, 'TST-F11-DUP', 'Cenário duplicado', '2031-04-01')::text, true) is not null as dup \gset
select is((select count(*)::int from public.projecao_itens where projecao_id = current_setting('teste.dup')::uuid), 1, 'Duplicação copia os produtos');

-- Projeção agregada não recebe produtos.
select throws_ok($$ select public.salvar_projecao(
  '{"codigo":"TST-F11-REF","nome":"Agregada F11","competencia":"2031-03-01","modo":"consolidado","receita_bruta":"1000","status_dado":"ficticia","origem":"Teste","data_referencia":"2031-01-01","responsavel":"Gestor"}',
  '[{"produto_id":"00000000-0000-0000-0000-0000001100a1","quantidade":"1"}]', '[]') $$,
  'P0001', null, 'Projeção agregada com produtos é recusada');

-- Vendedor não grava (RLS vale dentro da função).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000011a2","role":"authenticated"}', true);
select throws_ok($$ select public.salvar_projecao(
  '{"codigo":"TST-F11-VEN","nome":"Vendedor","competencia":"2031-03-01","modo":"consolidado","status_dado":"pendente","origem":"Teste","data_referencia":"2031-01-01","responsavel":"Vendedor"}', '[]', '[]') $$,
  '42501', null, 'Vendedor não cria projeção');

reset role;
set local role anon;
select throws_ok($$ select public.duplicar_projecao(gen_random_uuid(), 'X1', 'X', '2031-01-01') $$, '42501', null, 'Visitante sem login não executa as funções');
reset role;

select * from finish();
rollback;
