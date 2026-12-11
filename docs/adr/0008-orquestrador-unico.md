# ADR 0008: GitHub Actions como único orquestrador

- Situação: aceita
- Data: 2026-12-11

## Contexto

Migrations e deploys concorrentes podem publicar código novo com banco velho.

## Decisão

Só o GitHub Actions aplica migrations (`supabase db push`) e publica (`railway up`), nesta ordem: testes, migrations, deploy, verificação de saúde. Autodeploy da Railway e integração Git do Supabase ficam desligados.

## Alternativa descartada

Autodeploy da Railway e integração Git do Supabase.

## Consequências

Uma ordem garantida e um só lugar para olhar. Produção exige aprovação manual.
