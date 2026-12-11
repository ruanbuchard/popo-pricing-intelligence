# Regras do projeto para agentes

Leia também [README.md](README.md), [BUSINESS_RULES.md](BUSINESS_RULES.md), [FINANCIAL_METHODOLOGY.md](FINANCIAL_METHODOLOGY.md) e [SECURITY.md](SECURITY.md).

## Idioma

- Documentação, mensagens de interface e nomes de tabelas e colunas em português do Brasil (sem acento em identificadores). Inglês só quando a ferramenta exigir.
- Commits no padrão Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).

## Dinheiro e cálculo

- Todo cálculo financeiro usa `Decimal.js`. Nunca `number` para dinheiro ou percentual.
- Arredondar (ROUND_HALF_UP, 2 casas) só na exibição.
- O motor financeiro (`src/modules/pricing-engine`) é código puro: sem banco, rede ou tela.
- Dado ausente nunca vira zero. Sinalize como `pendente`.
- Não invente alíquotas, custos ou regime tributário. O MVP usa dados `ficticia`.
- Toda fórmula nova precisa de teste com valor esperado calculado à parte.

## Banco de dados

- Mudanças só por migration em `supabase/migrations`. Nunca altere produção à mão.
- Toda tabela nova em `public` tem RLS ligado, políticas por operação e teste pgTAP.
- Nada de `drop`, `truncate` ou `delete from` sem a linha `-- autorizado-destrutivo: <nome> <data>` e autorização explícita do dono.
- Não exclua registros de negócio: inative (`ativo = false`).

## Segurança

- Nunca grave chaves no repositório. Use `.env.local` (ignorado) e os cofres do GitHub e do Railway.
- Segredos não podem ter prefixo `NEXT_PUBLIC_`. Código que usa segredo importa `server-only`.
- Nunca use credenciais de produção em desenvolvimento ou homologação.

## IA

- A IA explica resultados prontos. Não calcula, não grava, não roda SQL e não muda preços.
- Resposta sempre validada por esquema Zod. O sistema precisa funcionar com `AI_ENABLED=false`.

## Antes de dizer que terminou

Rode `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` e, se mexeu no banco, `npm run db:test`. Registre o resultado no relatório da fase.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
