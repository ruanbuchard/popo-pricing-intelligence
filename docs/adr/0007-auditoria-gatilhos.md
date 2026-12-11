# ADR 0007: Auditoria por gatilhos do banco

- Situação: aceita
- Data: 2026-12-11

## Contexto

Toda mudança em dados sensíveis precisa ficar registrada, quem fez, quando e o que mudou.

## Decisão

Gatilhos `private.registrar_auditoria()` gravam em `log_auditoria`, que bloqueia update e delete.

## Alternativa descartada

Registrar no código da aplicação, que deixa escapar alterações feitas fora da tela.

## Consequências

Nenhuma alteração escapa. A auditoria cresce com o tempo e precisará de política de retenção.
