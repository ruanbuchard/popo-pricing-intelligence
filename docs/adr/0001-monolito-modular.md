# ADR 0001: Monólito modular em Next.js

- Situação: aceita
- Data: 2026-12-11

## Contexto

Uma pessoa desenvolve, em pouco tempo, um único produto para uma empresa de 10 funcionários.

## Decisão

Uma única aplicação Next.js (telas e servidor juntos), dividida em módulos com fronteiras claras em `src/modules`.

## Alternativa descartada

Microsserviços: mais peças para publicar, monitorar e depurar, sem ganho nesse tamanho.

## Consequências

Um só deploy e um só repositório. Se um módulo crescer muito, as fronteiras já facilitam separar depois.
