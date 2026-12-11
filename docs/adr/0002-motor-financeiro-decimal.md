# ADR 0002: Motor financeiro em TypeScript puro com Decimal.js

- Situação: aceita
- Data: 2026-12-11

## Contexto

Preços e margens precisam ser exatos, reproduzíveis e explicáveis. `number` do JavaScript erra em contas como 0,1 + 0,2.

## Decisão

O módulo `pricing-engine` é código puro (sem banco, rede ou tela) e faz toda a aritmética com Decimal.js. Arredondamento só na exibição.

## Alternativa descartada

Calcular em SQL (difícil de testar e explicar) ou pela IA (não determinístico, pode inventar).

## Consequências

Testes rápidos com valores esperados conhecidos. O motor é a única fonte oficial de números.
