-- Usuarios de demonstracao SOMENTE para o banco local do desenvolvedor.
-- As senhas sao publicas (demo-local-123) e nunca podem existir em
-- homologacao ou producao. scripts/carregar-demo-local.sh recusa qualquer
-- banco que nao seja o local. Em homologacao, os usuarios sao criados pelo
-- painel do Supabase, com senhas fortes fora do repositorio.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
  u.email, extensions.crypt('demo-local-123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'admin@popo.local'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'gestor@popo.local'),
  ('a0000000-0000-0000-0000-000000000003'::uuid, 'vendedor@popo.local'),
  ('a0000000-0000-0000-0000-000000000004'::uuid, 'inativo@popo.local')
) as u (id, email)
on conflict (id) do nothing;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
select gen_random_uuid(), u.id, u.id::text,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like '%@popo.local'
  and not exists (select 1 from auth.identities i where i.user_id = u.id);

insert into public.perfis (usuario_id, nome, papel, ativo) values
  ('a0000000-0000-0000-0000-000000000001', 'Ana Administradora (demo)', 'admin', true),
  ('a0000000-0000-0000-0000-000000000002', 'Gustavo Gestor (demo)', 'gestor', true),
  ('a0000000-0000-0000-0000-000000000003', 'Vera Vendedora (demo)', 'vendedor', true),
  ('a0000000-0000-0000-0000-000000000004', 'Igor Inativo (demo)', 'gestor', false)
on conflict (usuario_id) do nothing;
