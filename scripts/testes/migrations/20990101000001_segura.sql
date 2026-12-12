-- drop table antiga;  (comentario: nao deve ser sinalizado)
create table public.exemplo (id bigint primary key);
create trigger t before truncate on public.exemplo for each statement execute function private.f();
grant execute on function private.f() to authenticated;
