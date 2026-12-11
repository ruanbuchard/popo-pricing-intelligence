# ADR 0004: Vigência por intervalo de datas

- Situação: aceita
- Data: 2026-12-11

## Contexto

Tributos, taxas e custos mudam. É preciso saber qual valor valia em qualquer data passada.

## Decisão

Cada parâmetro tem `vigente_de` e `vigente_ate`. Uma restrição de exclusão no PostgreSQL impede dois períodos sobrepostos.

## Alternativa descartada

Sobrescrever o valor antigo, perdendo o histórico.

## Consequências

Histórico confiável e recálculo de qualquer data. Consultas sempre filtram pela data de referência.
