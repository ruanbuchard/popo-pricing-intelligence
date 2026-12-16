-- Fase 12.4: prévia forjada pela API é conferida no banco (segurança residual da importação).
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000012b1', 'gestor-f124@demo.local');
insert into public.perfis (usuario_id, nome, papel) values ('00000000-0000-0000-0000-0000000012b1', 'Gestor F12.4', 'gestor');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000012b1","role":"authenticated"}', true);

select throws_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
  values ('fornecedores', 'p1.xlsx', repeat('1', 64), 10, 1, 1, 0, 0,
  '[{"linha":2,"acao":"erro","chave":"X","dados":{"codigo":"PRV-X","nome":"Com erro"},"mensagens":["x"]}]') $$,
  '23514', null, 'Contagem forjada (erro declarado como novo) é recusada');

select throws_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
  values ('fornecedores', 'p2.xlsx', repeat('2', 64), 10, 1, 1, 0, 0, '[{"linha":2,"acao":"aprovado","dados":{}}]') $$,
  '23514', null, 'Ação desconhecida na linha é recusada');

select throws_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
  values ('fornecedores', 'p3.xlsx', repeat('3', 64), 10, 1, 1, 0, 0, '[{"linha":2,"acao":"novo","chave":"X"}]') $$,
  '23514', null, 'Linha nova sem dados é recusada');

select throws_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
  values ('custos_reposicao', 'p4.xlsx', repeat('4', 64), 10, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"X","dados":{"produto_codigo":"VOL-45","vigencia_inicio":"2095-01-01","custo_unitario":"3.7e2","status_dado":"ficticia","origem":"Teste","data_referencia":"2026-12-16","responsavel":"Teste"}}]') $$,
  '23514', null, 'Valor com expoente é recusado');

select throws_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
  values ('custos_reposicao', 'p5.xlsx', repeat('5', 64), 10, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"X","dados":{"produto_codigo":"VOL-45","vigencia_inicio":"2095-01-01","custo_unitario":"370.12345","status_dado":"ficticia","origem":"Teste","data_referencia":"2026-12-16","responsavel":"Teste"}}]') $$,
  '23514', null, 'Valor com mais de 4 casas (que o banco arredondaria) é recusado');

select throws_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
  values ('tributos_venda', 'p6.xlsx', repeat('6', 64), 10, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"X","dados":{"nome":"Tributo","taxa":"5.5","vigencia_inicio":"2095-01-01","status_dado":"ficticia","origem":"Teste","data_referencia":"2026-12-16","responsavel":"Teste"}}]') $$,
  '23514', null, 'Percentual em pontos (5.5 em vez de 0.055) é recusado');

select throws_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
  values ('tributos_venda', 'p7.xlsx', repeat('7', 64), 10, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"X","dados":{"nome":"Tributo","taxa":"0.055","vigencia_inicio":"01/01/2095","status_dado":"ficticia","origem":"Teste","data_referencia":"2026-12-16","responsavel":"Teste"}}]') $$,
  '23514', null, 'Data fora do formato do servidor é recusada');

select lives_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
  values ('tributos_venda', 'p8.xlsx', repeat('8', 64), 10, 2, 1, 0, 1,
  '[{"linha":1,"acao":"exemplo","chave":"","dados":{},"mensagens":[]},
    {"linha":2,"acao":"novo","chave":"X","dados":{"nome":"Tributo","taxa":"0.047525","vigencia_inicio":"2095-01-01","vigencia_fim":null,"status_dado":"ficticia","origem":"Teste","data_referencia":"2026-12-16","responsavel":"Teste"},"mensagens":[]},
    {"linha":3,"acao":"erro","chave":"Y","dados":{"nome":"Y","taxa":null},"mensagens":["x"]}]') $$,
  'Prévia no formato do servidor, com contagens corretas, é aceita');

select ok(exists (select 1 from pg_trigger where tgname = 'importacoes_previa_consistente' and tgrelid = 'public.importacoes'::regclass), 'Gatilho de coerência da prévia instalado');

select * from finish();
rollback;
