-- Testes das politicas de acesso de perfis e auditoria (Fase 02, matriz de acesso).
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

-- Usuarios ficticios de teste.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@demo.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'gestor@demo.local'),
  ('00000000-0000-0000-0000-0000000000a3', 'vendedor@demo.local');

insert into public.perfis (usuario_id, nome, papel) values
  ('00000000-0000-0000-0000-0000000000a1', 'Admin Demo', 'admin'),
  ('00000000-0000-0000-0000-0000000000a2', 'Gestor Demo', 'gestor'),
  ('00000000-0000-0000-0000-0000000000a3', 'Vendedor Demo', 'vendedor');

-- F10-R06: isola o teste de dados preexistentes (por exemplo, a carga de
-- demonstracao). Dentro da transacao, os outros perfis ficam inativos; o
-- rollback no fim desfaz tudo. Nenhuma regra de integridade e afrouxada.
update public.perfis set ativo = false where usuario_id not in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a3');

select is(
  (select count(*)::int from public.log_auditoria where tabela = 'perfis' and acao = 'INSERT'
     and dados_novos->>'usuario_id' in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a3')),
  3,
  'RN-AU01: cada perfil criado gera um registro de auditoria'
);

-- Visitante sem login (anon) nao le nada.
set local role anon;
select throws_ok(
  $$ select * from public.perfis $$,
  '42501',
  null,
  'RN-A01: visitante sem login nao le perfis'
);
reset role;

-- Vendedor
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);

select is((select count(*)::int from public.perfis), 1, 'Vendedor ve apenas o proprio perfil');
select is_empty(
  $$ update public.perfis set papel = 'admin' where usuario_id = '00000000-0000-0000-0000-0000000000a3' returning id $$,
  'RN-A05: Vendedor nao muda o proprio papel'
);
select is_empty($$ select * from public.log_auditoria $$, 'Vendedor nao le a auditoria');
select throws_ok(
  $$ insert into public.log_auditoria (tabela, acao) values ('x', 'INSERT') $$,
  '42501',
  null,
  'RN-AU02: ninguem insere auditoria diretamente'
);

-- Gestor
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);

select is((select count(*)::int from public.perfis), 1, 'Gestor ve apenas o proprio perfil');
select isnt_empty($$ select * from public.log_auditoria $$, 'Gestor le a auditoria');

-- Administrador (compara com o total real da tabela, para nao depender de outros dados)
reset role;
select set_config('teste.total_perfis', (select count(*)::text from public.perfis), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select is((select count(*)::int from public.perfis), current_setting('teste.total_perfis')::int, 'Administrador ve todos os perfis');
select isnt_empty(
  $$ update public.perfis set nome = 'Gestor Renomeado' where usuario_id = '00000000-0000-0000-0000-0000000000a2' returning id $$,
  'Administrador altera outro perfil'
);
select throws_ok(
  $$ update public.perfis set ativo = false where usuario_id = '00000000-0000-0000-0000-0000000000a1' $$,
  'P0001',
  null,
  'RN-A05: o ultimo Administrador ativo nao pode ser desativado'
);

reset role;

select throws_ok(
  $$ delete from public.log_auditoria $$,
  'P0001',
  null,
  'RN-AU02: a auditoria nao pode ser apagada nem pelo dono do banco'
);

select * from finish();
rollback;
