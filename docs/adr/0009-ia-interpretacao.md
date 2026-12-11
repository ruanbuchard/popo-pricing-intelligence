# ADR 0009: IA como camada de interpretação

- Situação: aceita
- Data: 2026-12-11

## Contexto

A IA ajuda a explicar resultados, mas não pode inventar números nem alterar dados.

## Decisão

A IA recebe um resumo pronto do motor financeiro e responde em formato fixo (Structured Outputs, validado com Zod). Não tem ferramentas, acesso ao banco nem permissão de escrita.

## Alternativa descartada

Agente com acesso ao banco e ferramentas.

## Consequências

Risco baixo e sistema funcional com a IA desligada (`AI_ENABLED=false`).
