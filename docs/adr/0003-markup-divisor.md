# ADR 0003: Markup divisor com percentuais sobre o preço

- Situação: aceita
- Data: 2026-12-11

## Contexto

Tributos, comissões e taxas de cartão incidem sobre o preço de venda, não sobre o custo.

## Decisão

Preço = Custo / (1 − soma dos percentuais sobre o preço). Ver [FINANCIAL_METHODOLOGY.md](../../FINANCIAL_METHODOLOGY.md).

## Alternativa descartada

Markup multiplicador sobre o custo, que subprecifica quando os percentuais são altos.

## Consequências

A margem desejada é atingida de fato. A soma dos percentuais precisa ser menor que 100%, e o sistema bloqueia o contrário.
