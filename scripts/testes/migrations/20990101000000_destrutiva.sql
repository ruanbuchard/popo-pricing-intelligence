-- drop table antiga;  (comentario nao conta)
-- autorizado-destrutivo: Fulano 2026-01-01
ALTER   TABLE public.x
  DROP COLUMN y;
Delete From public.z where true;
update public.perfis set nome = 'a';
alter table public.a rename to b;
alter table public.a alter column c type text;
do $$ begin execute 'drop table t'; end $$;
