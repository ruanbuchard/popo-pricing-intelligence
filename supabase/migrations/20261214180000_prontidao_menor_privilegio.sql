-- Fase 06 (F05-R02): revisao de seguranca da funcao de prontidao do banco.
--
-- Conferido na migration 20261213220000:
-- - security definer com search_path vazio e objetos qualificados (public.*);
-- - sem parametros, sem SQL dinamico, sem escrita (stable) e devolve so true;
-- - sem grant para PUBLIC.
--
-- Ajuste de menor privilegio: quem chama a funcao e o /api/ready, sem sessao,
-- com a chave publicavel (papel anon). Usuarios logados nao precisam dela.
revoke execute on function public.verificar_prontidao_banco() from authenticated;

comment on function public.verificar_prontidao_banco() is
  'REV-05/F05-R02: confirma que as tabelas financeiras existem e respondem. Sem parametros, sem escrita, sem SQL dinamico. Devolve somente true. Executavel apenas por anon (e service_role).';
