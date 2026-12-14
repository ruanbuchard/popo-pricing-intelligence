-- F05-R02: seguranca da funcao public.verificar_prontidao_banco().
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

select has_function('public', 'verificar_prontidao_banco', array[]::text[], 'A funcao existe e nao recebe parametros');
select function_returns('public', 'verificar_prontidao_banco', array[]::text[], 'boolean', 'Devolve apenas boolean');
select is_definer('public', 'verificar_prontidao_banco', array[]::text[], 'Roda como security definer (anon nao le as tabelas)');
select volatility_is('public', 'verificar_prontidao_banco', array[]::text[], 'stable', 'Declarada stable: nao grava');

select is(
  (select proconfig from pg_proc where oid = 'public.verificar_prontidao_banco()'::regprocedure),
  array['search_path=""'],
  'search_path fixo e vazio'
);

select ok(
  (select prosrc !~* '(execute|insert|update|delete|truncate|drop|alter|grant|copy)\s'
   from pg_proc where oid = 'public.verificar_prontidao_banco()'::regprocedure),
  'Corpo sem SQL dinamico nem comandos de escrita'
);

select ok(not has_function_privilege('public', 'public.verificar_prontidao_banco()', 'execute'), 'PUBLIC nao executa');
select ok(has_function_privilege('anon', 'public.verificar_prontidao_banco()', 'execute'), 'anon executa (uso pelo /api/ready)');
select ok(not has_function_privilege('authenticated', 'public.verificar_prontidao_banco()', 'execute'), 'authenticated nao precisa executar');

set local role anon;
select is(public.verificar_prontidao_banco(), true, 'anon recebe so true');
select throws_ok($$ select 1 from public.politicas_preco $$, '42501', null, 'anon continua sem ler politicas_preco diretamente');
select throws_ok($$ select 1 from public.regras_bateria_usada $$, '42501', null, 'anon continua sem ler regras_bateria_usada diretamente');
reset role;

select * from finish();
rollback;
