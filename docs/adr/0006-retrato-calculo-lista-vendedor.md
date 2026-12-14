# ADR 0006: Retrato de cada cálculo e lista separada para o vendedor

- Situação: substituída em parte pela [ADR 0011](0011-projecao-comercial-e-historico.md) (Fase 06)
- Data: 2026-12-11

## Contexto

O preço precisa ser auditável depois, e o vendedor não pode ver custo nem margem. RLS filtra linhas, não colunas.

## Decisão

Cada cálculo grava um retrato em `calculos_preco` (entradas, resultados, versões dos parâmetros). O gestor publica os preços em `tabela_precos_vendedor`, a única tabela que o vendedor lê.

## Alternativa descartada

Calcular sempre na hora para todos os perfis.

## Consequências

Auditoria completa do preço e isolamento do vendedor. Custo extra: manter a publicação sincronizada.
