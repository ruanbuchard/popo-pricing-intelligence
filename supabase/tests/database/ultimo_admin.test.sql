-- Fase 04.1 (AUD-08): o ultimo Administrador ativo nao some por exclusao,
-- exclusao em cascata ou truncate. A concorrencia e testada em
-- scripts/testar-concorrencia-admin.sh (exige duas conexoes).
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'admin1@demo.local'),
  ('00000000-0000-0000-0000-0000000000b2', 'admin2@demo.local');

insert into public.perfis (usuario_id, nome, papel) values
  ('00000000-0000-0000-0000-0000000000b1', 'Admin Um', 'admin'),
  ('00000000-0000-0000-0000-0000000000b2', 'Admin Dois', 'admin');

-- F10-R06: isola o teste de dados preexistentes (por exemplo, a carga de
-- demonstracao). Dentro da transacao, os outros perfis ficam inativos; o
-- rollback no fim desfaz tudo. Nenhuma regra de integridade e afrouxada.
update public.perfis set ativo = false where usuario_id not in ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2');

select lives_ok(
  $$ delete from public.perfis where usuario_id = '00000000-0000-0000-0000-0000000000b2' $$,
  'Com dois administradores, um deles pode ser removido'
);

select throws_ok(
  $$ delete from public.perfis where usuario_id = '00000000-0000-0000-0000-0000000000b1' $$,
  'P0001',
  null,
  'O ultimo Administrador ativo nao pode ser apagado'
);

select throws_ok(
  $$ delete from auth.users where id = '00000000-0000-0000-0000-0000000000b1' $$,
  'P0001',
  null,
  'Apagar o usuario em auth.users nao remove o ultimo Administrador por cascata'
);

select throws_ok(
  $$ truncate public.perfis cascade $$,
  'P0001',
  null,
  'A tabela de perfis nao pode ser esvaziada'
);

select throws_ok(
  $$ update public.perfis set papel = 'gestor' where usuario_id = '00000000-0000-0000-0000-0000000000b1' $$,
  'P0001',
  null,
  'O ultimo Administrador ativo nao pode ser rebaixado'
);

select is(
  (select count(*)::int from public.perfis where papel = 'admin' and ativo),
  1,
  'Continua existindo um Administrador ativo'
);

select * from finish();
rollback;
