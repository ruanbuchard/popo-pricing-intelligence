# ADR 0005: Perfis em tabela própria e RLS

- Situação: aceita
- Data: 2026-12-11

## Contexto

Admin, gestor e vendedor têm acessos diferentes. A regra precisa valer mesmo se alguém chamar a API direto.

## Decisão

Tabela `perfis` com o papel de cada usuário. Políticas de RLS por tabela e operação usam `private.papel_atual()`, uma função `SECURITY DEFINER` em esquema não exposto.

## Alternativa descartada

Controlar acesso só na tela.

## Consequências

Segurança no banco, testada com pgTAP. Cada tabela nova exige políticas e testes.
