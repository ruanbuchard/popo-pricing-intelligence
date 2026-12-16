-- Fase 12.1: central de importação (RLS, transação, idempotência, rastreabilidade).
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

select ok((select rowsecurity from pg_tables where schemaname = 'public' and tablename = 'importacoes'), 'RLS ligado em importacoes');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000012a1', 'gestor-f12@demo.local'),
  ('00000000-0000-0000-0000-0000000012a2', 'vendedor-f12@demo.local');
insert into public.perfis (usuario_id, nome, papel) values
  ('00000000-0000-0000-0000-0000000012a1', 'Gestor F12', 'gestor'),
  ('00000000-0000-0000-0000-0000000012a2', 'Vendedor F12', 'vendedor');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000012a1","role":"authenticated"}', true);

-- Prévia válida: 2 novos, 1 existente.
insert into public.importacoes (id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
values ('00000000-0000-0000-0000-0000000012f1', 'fornecedores', 'a.xlsx', repeat('a', 64), 100, 3, 2, 1, 0,
  '[{"linha":2,"acao":"novo","chave":"TST-IMP-A","dados":{"codigo":"TST-IMP-A","nome":"Importado A"},"mensagens":[]},
    {"linha":3,"acao":"novo","chave":"TST-IMP-B","dados":{"codigo":"TST-IMP-B","nome":"Importado B"},"mensagens":[]},
    {"linha":4,"acao":"existente","chave":"TST-IMP-A","dados":{},"mensagens":[]}]');

select is((select count(*)::int from public.fornecedores where codigo like 'TST-IMP-%'), 0, 'A prévia não grava nada nos cadastros');

select is((public.confirmar_importacao('00000000-0000-0000-0000-0000000012f1') ->> 'gravados')::int, 2, 'Confirmação grava só as linhas novas');
select is((select count(*)::int from public.fornecedores where importacao_id = '00000000-0000-0000-0000-0000000012f1'), 2, 'Cada registro guarda o identificador da importação');
select is((select status from public.importacoes where id = '00000000-0000-0000-0000-0000000012f1'), 'confirmada', 'Importação fica confirmada');
select ok(exists (select 1 from public.log_auditoria where tabela = 'fornecedores' and dados_novos ->> 'codigo' = 'TST-IMP-A'), 'Registros importados aparecem na auditoria');

select throws_ok($$ select public.confirmar_importacao('00000000-0000-0000-0000-0000000012f1') $$, 'P0001', null, 'Importação confirmada não é confirmada de novo');

-- Mesmo arquivo (mesmo hash) para o mesmo modelo: bloqueado.
insert into public.importacoes (id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
values ('00000000-0000-0000-0000-0000000012f2', 'fornecedores', 'a-copia.xlsx', repeat('a', 64), 100, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"TST-IMP-C","dados":{"codigo":"TST-IMP-C","nome":"Importado C"},"mensagens":[]}]');
select throws_ok($$ select public.confirmar_importacao('00000000-0000-0000-0000-0000000012f2') $$, 'P0001', null, 'O mesmo arquivo não é importado duas vezes (idempotência)');

-- Transação: uma linha recusada pelo banco desfaz todas.
insert into public.importacoes (id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
values ('00000000-0000-0000-0000-0000000012f3', 'fornecedores', 'b.xlsx', repeat('b', 64), 100, 2, 2, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"TST-IMP-D","dados":{"codigo":"TST-IMP-D","nome":"Importado D"},"mensagens":[]},
    {"linha":3,"acao":"novo","chave":"tst-invalido","dados":{"codigo":"tst-invalido","nome":"Código inválido"},"mensagens":[]}]');
select throws_ok($$ select public.confirmar_importacao('00000000-0000-0000-0000-0000000012f3') $$, '23514', null, 'Linha recusada pelo banco aborta a importação');
select is((select count(*)::int from public.fornecedores where codigo = 'TST-IMP-D'), 0, 'Nada da importação recusada foi gravado');

-- Prévia com erro não pode ser confirmada.
insert into public.importacoes (id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
values ('00000000-0000-0000-0000-0000000012f4', 'fornecedores', 'c.xlsx', repeat('c', 64), 100, 1, 0, 0, 1,
  '[{"linha":2,"acao":"erro","chave":"X","dados":{},"mensagens":["Nome: obrigatório."]}]');
select throws_ok($$ select public.confirmar_importacao('00000000-0000-0000-0000-0000000012f4') $$, 'P0001', null, 'Prévia com erros não é gravada');

select throws_ok($$ update public.importacoes set linhas = '[{"linha":9}]' where id = '00000000-0000-0000-0000-0000000012f4' $$, 'P0001', null, 'A prévia não pode ser trocada depois de criada');

-- F12-R01: abas diferentes do MESMO arquivo (mesmo hash) são modelos diferentes e podem ser importadas.
insert into public.importacoes (id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
values ('00000000-0000-0000-0000-0000000012f5', 'produtos', 'a.xlsx', repeat('a', 64), 100, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"TST-IMP-BAT","dados":{"codigo":"TST-IMP-BAT","marca":"Marca","modelo":"60Ah","categoria":"automotiva","capacidade_ah":"60","fornecedor_codigo":"TST-IMP-A"},"mensagens":[]}]');
select is((public.confirmar_importacao('00000000-0000-0000-0000-0000000012f5') ->> 'gravados')::int, 1, 'Outra aba do mesmo arquivo (Baterias) é importada');
insert into public.importacoes (id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
values ('00000000-0000-0000-0000-0000000012f6', 'custos_reposicao', 'a.xlsx', repeat('a', 64), 100, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"TST-IMP-BAT","dados":{"produto_codigo":"TST-IMP-BAT","vigencia_inicio":"2027-01-01","custo_unitario":"370","status_dado":"ficticia","origem":"Teste","data_referencia":"2027-01-01","responsavel":"Teste"},"mensagens":[]}]');
select is((public.confirmar_importacao('00000000-0000-0000-0000-0000000012f6') ->> 'gravados')::int, 1, 'Terceira aba do mesmo arquivo (Custos) é importada');
select is((select count(*)::int from public.importacoes where hash_arquivo = repeat('a', 64) and status = 'confirmada'), 3, 'O hash é controlado por modelo: 3 abas confirmadas do mesmo arquivo');

-- Prévia desatualizada: registro criado por outra pessoa entre a validação e a confirmação.
insert into public.importacoes (id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
values ('00000000-0000-0000-0000-0000000012f7', 'fornecedores', 'e.xlsx', repeat('e', 64), 100, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"TST-IMP-E","dados":{"codigo":"TST-IMP-E","nome":"Do arquivo"},"mensagens":[]}]');
insert into public.fornecedores (codigo, nome) values ('TST-IMP-E', 'Criado na tela');
select is(public.confirmar_importacao('00000000-0000-0000-0000-0000000012f7') - 'existentesNaPrevia', '{"gravados":0,"jaExistiam":1}'::jsonb, 'Registro criado depois da prévia não é duplicado nem sobrescrito');
select is((select nome from public.fornecedores where codigo = 'TST-IMP-E'), 'Criado na tela', 'O cadastro feito na tela é preservado');

-- Bateria inativada entre a prévia e a confirmação: nada é gravado.
insert into public.importacoes (id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
values ('00000000-0000-0000-0000-0000000012f8', 'custos_reposicao', 'f.xlsx', repeat('f', 64), 100, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"TST-IMP-BAT","dados":{"produto_codigo":"TST-IMP-BAT","vigencia_inicio":"2027-02-01","custo_unitario":"380","status_dado":"ficticia","origem":"Teste","data_referencia":"2027-02-01","responsavel":"Teste"},"mensagens":[]}]');
update public.produtos set ativo = false where codigo = 'TST-IMP-BAT';
select throws_ok($$ select public.confirmar_importacao('00000000-0000-0000-0000-0000000012f8') $$, 'P0001', null, 'Bateria inativada depois da prévia bloqueia a gravação');
select is((select count(*)::int from public.custos_reposicao where vigencia_inicio = '2027-02-01' and importacao_id is not null), 0, 'Nada foi gravado para a bateria inativa');

-- Prévia montada direto pela API (sem o servidor) continua sujeita às regras do banco.
insert into public.importacoes (id, modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
values ('00000000-0000-0000-0000-0000000012f9', 'fornecedores', 'g.xlsx', repeat('9', 64), 100, 1, 1, 0, 0,
  '[{"linha":2,"acao":"novo","chave":"X","dados":{"codigo":"TST-IMP-G","nome":"x"},"mensagens":[]}]');
select throws_ok($$ select public.confirmar_importacao('00000000-0000-0000-0000-0000000012f9') $$, '23514', null, 'Prévia forjada com dado inválido (nome curto) é recusada pelo banco');

-- Só a gravação controlada marca uma importação como confirmada.
select throws_ok($$ update public.importacoes set status = 'confirmada', confirmado_em = now() where id = '00000000-0000-0000-0000-0000000012f9' $$, 'P0001', null, 'Status confirmada não pode ser posto direto pela API');
select throws_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas, status, confirmado_em)
  values ('fornecedores', 'h.xlsx', repeat('8', 64), 1, 0, 0, 0, 0, '[]', 'confirmada', now()) $$, '42501', null, 'Importação não nasce confirmada');

-- Vendedor não lê nem cria importações.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000012a2","role":"authenticated"}', true);
select is((select count(*)::int from public.importacoes), 0, 'Vendedor não vê importações');
select throws_ok($$ insert into public.importacoes (modelo, nome_arquivo, hash_arquivo, tamanho_bytes, total_linhas, novos, existentes, erros, linhas)
  values ('fornecedores', 'v.xlsx', repeat('d', 64), 1, 0, 0, 0, 0, '[]') $$, '42501', null, 'Vendedor não cria importações');

select throws_ok($$ select public.confirmar_importacao('00000000-0000-0000-0000-0000000012f9') $$, 'P0002', null, 'Vendedor não confirma a prévia de outro perfil (RLS)');

reset role;
select * from finish();
rollback;
