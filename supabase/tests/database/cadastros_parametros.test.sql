-- Fase 05: RLS, qualidade, vigencia, historico e auditoria dos cadastros e parametros.
begin;
create extension if not exists pgtap with schema extensions;

select plan(33);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'admin5@demo.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'gestor5@demo.local'),
  ('00000000-0000-0000-0000-0000000000b3', 'vendedor5@demo.local'),
  ('00000000-0000-0000-0000-0000000000b4', 'gestorinativo5@demo.local');
insert into public.perfis (usuario_id, nome, papel, ativo) values
  ('00000000-0000-0000-0000-0000000000b1', 'Admin', 'admin', true),
  ('00000000-0000-0000-0000-0000000000b2', 'Gestor', 'gestor', true),
  ('00000000-0000-0000-0000-0000000000b3', 'Vendedor', 'vendedor', true),
  ('00000000-0000-0000-0000-0000000000b4', 'Gestor inativo', 'gestor', false);

-- RLS ligado em todas as tabelas novas.
select is(
  (select count(*)::int from pg_tables
   where schemaname = 'public' and rowsecurity
     and tablename in ('fornecedores', 'categorias_devolucao', 'produtos', 'custos_aquisicao', 'custos_reposicao',
       'precos_tabela', 'tributos_venda', 'despesas_variaveis', 'condicoes_pagamento', 'despesas_fixas',
       'faturamento_previsto', 'politicas_preco', 'regras_bateria_usada')),
  13,
  'RLS ligado nas 13 tabelas da Fase 05'
);

-- ---------------------------------------------------------------- Gestor grava
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);

select lives_ok($$
  insert into public.fornecedores (id, codigo, nome) values ('00000000-0000-0000-0000-00000000f001', 'FORN-T1', 'Fornecedor Teste');
  insert into public.categorias_devolucao (id, codigo, nome) values
    ('00000000-0000-0000-0000-00000000c001', 'TST-P60', 'Ate 60 Ah'),
    ('00000000-0000-0000-0000-00000000c002', 'TST-M90', '61 a 90 Ah');
  insert into public.produtos (id, codigo, marca, modelo, categoria, capacidade_ah, fornecedor_id, categoria_devolucao_id)
  values ('00000000-0000-0000-0000-00000000a001', 'BAT-T60', 'Marca Teste', 'T60', 'automotiva', 60,
          '00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000c001');
$$, 'Gestor cadastra fornecedor, categoria e bateria');

select lives_ok($$
  insert into public.custos_aquisicao (id, produto_id, vigencia_inicio, custo_unitario, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-0000000ca001', '00000000-0000-0000-0000-00000000a001', '2026-12-01', 350.0000, 'ficticia', 'Teste', '2026-12-01', 'Gestor');
$$, 'Gestor registra custo de aquisicao');

select is(
  (select criado_por from public.produtos where codigo = 'BAT-T60'),
  '00000000-0000-0000-0000-0000000000b2'::uuid,
  'Responsavel pelo registro preenchido pelo banco (criado_por)'
);

-- Historico de custos e imutavel.
select throws_ok(
  $$ update public.custos_aquisicao set custo_unitario = 1 where id = '00000000-0000-0000-0000-0000000ca001' $$,
  '42501', null, 'Custo de aquisicao nao pode ser alterado (sem permissao de UPDATE)'
);
select throws_ok(
  $$ delete from public.custos_aquisicao where id = '00000000-0000-0000-0000-0000000ca001' $$,
  '42501', null, 'Custo de aquisicao nao pode ser apagado'
);
select lives_ok($$
  insert into public.custos_aquisicao (produto_id, vigencia_inicio, custo_unitario, corrige_id, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000000a001', '2026-12-01', 351.0000, '00000000-0000-0000-0000-0000000ca001', 'ficticia', 'Correcao', '2026-12-02', 'Gestor');
$$, 'Correcao de custo e um registro novo apontando o corrigido');
select is((select count(*)::int from public.custos_aquisicao where produto_id = '00000000-0000-0000-0000-00000000a001'), 2,
  'Os dois custos ficam no historico');

-- Aquisicao e reposicao sao tabelas distintas.
select lives_ok($$
  insert into public.custos_reposicao (produto_id, vigencia_inicio, custo_unitario, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000000a001', '2026-12-01', 365.0000, 'ficticia', 'Teste', '2026-12-01', 'Gestor');
$$, 'Custo de reposicao fica em tabela propria');

-- Qualidade: valor vazio exige pendente; pendente exige valor vazio.
select throws_ok($$
  insert into public.tributos_venda (nome, taxa, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Sem valor', null, '2026-01-01', 'ficticia', 'Teste', '2026-01-01', 'Gestor');
$$, '23514', null, 'RN-Q02: valor vazio com status diferente de pendente e recusado');
select lives_ok($$
  insert into public.tributos_venda (nome, taxa, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Tributo pendente', null, '2026-01-01', 'pendente', 'Aguardando contador', '2026-01-01', 'Gestor');
$$, 'RN-Q02: valor vazio com status pendente e aceito (nao vira zero)');
select throws_ok($$
  insert into public.tributos_venda (nome, taxa, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Taxa invalida', 1.000000, '2026-01-01', 'ficticia', 'Teste', '2026-01-01', 'Gestor');
$$, '23514', null, 'Taxa de 100% ou mais e recusada');

-- Vigencia sem sobreposicao para o mesmo item.
select lives_ok($$
  insert into public.tributos_venda (nome, taxa, vigencia_inicio, vigencia_fim, status_dado, origem, data_referencia, responsavel)
  values ('Tributo A', 0.100000, '2026-01-01', '2026-06-30', 'ficticia', 'Teste', '2026-01-01', 'Gestor');
$$, 'Tributo com vigencia fechada');
select throws_ok($$
  insert into public.tributos_venda (nome, taxa, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Tributo A', 0.120000, '2026-06-01', 'ficticia', 'Teste', '2026-06-01', 'Gestor');
$$, '23P01', null, 'Vigencia sobreposta do mesmo tributo e recusada');
select lives_ok($$
  insert into public.tributos_venda (nome, taxa, vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('Tributo A', 0.120000, '2026-07-01', 'ficticia', 'Teste', '2026-07-01', 'Gestor');
$$, 'Vigencia seguinte do mesmo tributo e aceita');

-- Valor de parametro nao muda; so o fim da vigencia.
select throws_ok(
  $$ update public.tributos_venda set taxa = 0.2 where nome = 'Tributo A' and vigencia_inicio = '2026-07-01' $$,
  'P0001', null, 'O valor de um parametro nao pode ser sobrescrito'
);
select lives_ok(
  $$ update public.tributos_venda set vigencia_fim = '2026-12-31' where nome = 'Tributo A' and vigencia_inicio = '2026-07-01' $$,
  'O fim da vigencia pode ser registrado'
);
select throws_ok(
  $$ delete from public.tributos_venda where nome = 'Tributo A' $$,
  '42501', null, 'Parametros nao podem ser apagados'
);

-- REV-06: regras de bateria usada por categoria.
select lives_ok($$
  insert into public.regras_bateria_usada (categoria_devolucao_id, adicional_sem_devolucao, beneficio_liquido, percentual_despesas_adicional,
    vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000000c001', 70.0000, 70.0000, 0.150000, '2026-01-01', 'ficticia', 'Teste', '2026-01-01', 'Gestor');
$$, 'REV-06: regra vigente para a categoria TST-P60');
select throws_ok($$
  insert into public.regras_bateria_usada (categoria_devolucao_id, adicional_sem_devolucao, beneficio_liquido, percentual_despesas_adicional,
    vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000000c001', 80.0000, 70.0000, 0.150000, '2026-03-01', 'ficticia', 'Teste', '2026-03-01', 'Gestor');
$$, '23P01', null, 'REV-06: segunda regra sobreposta na mesma categoria e recusada');
select lives_ok($$
  insert into public.regras_bateria_usada (categoria_devolucao_id, adicional_sem_devolucao, beneficio_liquido, percentual_despesas_adicional,
    vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000000c002', 90.0000, 85.0000, 0.150000, '2026-01-01', 'ficticia', 'Teste', '2026-01-01', 'Gestor');
$$, 'REV-06: categoria diferente pode ter regra vigente ao mesmo tempo');
select throws_ok($$
  insert into public.regras_bateria_usada (categoria_devolucao_id, adicional_sem_devolucao, beneficio_liquido, percentual_despesas_adicional,
    vigencia_inicio, status_dado, origem, data_referencia, responsavel)
  values ('00000000-0000-0000-0000-00000000c002', null, 85.0000, 0.150000, '2027-01-01', 'ficticia', 'Teste', '2027-01-01', 'Gestor');
$$, '23514', null, 'REV-06: regra com valor vazio precisa estar pendente');

-- Politica: limite de desconto vazio e permitido (= nao configurado, RN-V02).
select lives_ok($$
  -- F10-R06: vigencia fechada em 2001, fora de qualquer politica de demonstracao.
  insert into public.politicas_preco (margem_desejada, desconto_maximo_vendedor, base_custo, vigencia_inicio, vigencia_fim, status_dado, origem, data_referencia, responsavel)
  values (0.100000, null, 'aquisicao', '2001-01-01', '2001-12-31', 'ficticia', 'Teste', '2001-01-01', 'Gestor');
$$, 'Politica sem limite do Vendedor (nao configurado) e aceita');

-- Auditoria de cada gravacao.
select ok(
  (select count(*) from public.log_auditoria where tabela = 'regras_bateria_usada' and acao = 'INSERT') >= 2,
  'Gravacoes em regras_bateria_usada vao para a auditoria'
);

-- --------------------------------------------------------------- Vendedor nao le
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}', true);
select is_empty($$ select 1 from public.custos_aquisicao $$, 'RN-A03: Vendedor nao le custos de aquisicao');
select is_empty($$ select 1 from public.custos_reposicao $$, 'RN-A03: Vendedor nao le custos de reposicao');
select is_empty($$ select 1 from public.despesas_fixas union all select 1 from public.despesas_variaveis $$,
  'RN-A03: Vendedor nao le despesas');
select is_empty($$ select 1 from public.politicas_preco $$, 'RN-A03: Vendedor nao le margem desejada');
select is_empty($$ select 1 from public.log_auditoria where tabela = 'custos_aquisicao' $$,
  'RN-A03: Vendedor nao ve custos pela auditoria');
select throws_ok($$
  insert into public.fornecedores (codigo, nome) values ('FORN-V', 'Vendedor tentando')
$$, '42501', null, 'Vendedor nao cadastra');

-- ------------------------------------------------------- Gestor inativo nao le
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}', true);
select is_empty($$ select 1 from public.produtos $$, 'RN-A04: usuario inativo nao le cadastros');

-- --------------------------------------------------------------- Visitante
reset role;
set local role anon;
select throws_ok($$ select 1 from public.produtos $$, '42501', null, 'Visitante sem login nao le cadastros');

-- REV-05: a funcao de prontidao responde so true, tambem para visitante.
select is(public.verificar_prontidao_banco(), true, 'REV-05: prontidao do banco responde true sem expor dados');

select * from finish();
rollback;
