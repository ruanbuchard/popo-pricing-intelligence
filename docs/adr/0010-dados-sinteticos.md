# ADR 0010: Dados sintéticos versionados

- Situação: aceita
- Data: 2026-12-11

## Contexto

O MVP precisa de dados para demonstrar, mas não pode usar nem misturar dados reais.

## Decisão

Um script versionado gera dados fictícios marcados com status `ficticia`. O script recusa rodar em produção.

## Alternativa descartada

Planilha de exemplo carregada à mão.

## Consequências

Demonstração reproduzível e sem risco de confusão com dados reais.
