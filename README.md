# Popô Pricing Intelligence

Plataforma de inteligência financeira para formação de preços e análise de rentabilidade das baterias da Popô Baterias.

> **Dados fictícios.** Esta versão (MVP) usa somente dados sintéticos. Nenhum número do sistema representa custos, preços, alíquotas ou o regime tributário reais da empresa.

## O que o sistema faz

- Calcula, para cada bateria, o preço de equilíbrio da contribuição, o preço de equilíbrio operacional estimado, o preço-alvo, o markup e a margem de contribuição.
- Dashboard gerencial com 6 indicadores, 4 gráficos, ranking de atenção financeira e central de riscos, com filtros por data, modalidade, base de custo, categoria e fornecedor.
- Mostra o reajuste necessário para o preço atual atingir o preço-alvo.
- Monta a tabela de preços por modalidade de recebimento (PIX, débito, crédito à vista e parcelado): mesmo custo, preço diferente só pela taxa.
- Simula descontos e formas de pagamento e mostra quanto de margem cada um consome e quanto volume adicional seria preciso para preservar a contribuição total.
- Marca a qualidade de cada dado (confirmada, estimada, pendente, fictícia) e não apresenta um preço como definitivo quando falta informação essencial.
- Usa um analista de IA (OpenAI) apenas para **interpretar** resultados já calculados. A IA nunca calcula, nunca altera dados e o sistema funciona sem ela.

## Situação atual

| Fase | Situação |
| --- | --- |
| 00 — Descoberta e planejamento | Concluída |
| 01 — Requisitos e regras de negócio | Concluída |
| 02 — Arquitetura e modelagem de dados | Concluída |
| 03 — Ambientes e repositório | Concluída, em produção (v0.1.0) |
| 04 — Motor financeiro | Concluída, em produção (v0.2.0) |
| 04.1 — Auditoria técnica e financeira | Concluída, em produção (v0.2.0) |
| 05 — Cadastros, custos e parâmetros | Concluída, em produção (v0.5.0) |
| 06 — Precificação e simulador financeiro | Concluída, em produção (v0.5.0) |
| 06.1 — Realinhamento estratégico | Concluída, em produção (v0.5.0) |
| 06.2 — Precificação por modalidade de recebimento | Concluída, em produção (v0.5.0) |
| 07 — Dashboard de inteligência financeira | Concluída, em produção (v0.5.0) |
| 08 — Analista financeiro com OpenAI | Concluída em homologação (v0.6.0) |
| 09 — Homologação final do MVP | Planejada |
| 10 — DRE gerencial e lucratividade | Planejada |
| 11 — Rentabilidade e investimentos | Planejada |
| 12 — Implantação empresarial com dados reais | Planejada |

### Menu

- **Visão gerencial:** Dashboard.
- **Inteligência financeira:** Precificação, Simulador financeiro, Analista IA.
- **Produtos e custos:** Baterias, Fornecedores, Histórico de custos.
- **Configurações financeiras:** Tributos, Despesas variáveis (operacionais e financeiras, incluindo as taxas de recebimento), Despesas fixas e faturamento, Metas de rentabilidade.
- **Administração:** Auditoria, Configurações.

O público do MVP é o proprietário e o gestor financeiro. Não é ERP nem sistema de vendas. A visão de longo prazo é um CFO Digital para pequenas e médias empresas (ver [ROADMAP.md](ROADMAP.md)).

## Tecnologias

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Zod, Decimal.js, Supabase (PostgreSQL, Auth, RLS), Vitest, GitHub Actions, Docker e Railway. Detalhes e motivos em [ARCHITECTURE.md](ARCHITECTURE.md) e em [docs/adr](docs/adr).

## Como rodar localmente

Pré-requisitos: Node.js 24 (veja `.nvmrc`) e Docker em execução.

```bash
npm ci                    # instala exatamente as versões do package-lock.json
cp .env.example .env.local
npm run db:start          # sobe o Supabase local e aplica as migrations
npm run dev               # http://localhost:3000
```

Depois de `npm run db:start`, copie a URL e a chave publicável exibidas para o `.env.local`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run lint` | Verifica o estilo e erros comuns do código |
| `npm run typecheck` | Confere os tipos do TypeScript |
| `npm test` | Roda os testes unitários (Vitest) |
| `npm run build` | Gera a versão de produção |
| `npm run db:start` / `db:stop` | Liga e desliga o Supabase local |
| `npm run db:reset` | Recria o banco local do zero a partir das migrations |
| `npm run db:test` | Roda os testes de segurança do banco (pgTAP) |

## Ambientes

| Ambiente | Branch | Banco | Aplicação |
| --- | --- | --- | --- |
| Desenvolvimento | feature branches | Supabase local | Local |
| Homologação | `develop` | Projeto Supabase de homologação | Railway, ambiente `staging` |
| Produção | `main` | Projeto Supabase de produção | Railway, ambiente `production`, com aprovação manual |

O passo a passo de configuração está em [docs/SETUP.md](docs/SETUP.md). Recuperação, rollback e backup estão em [docs/RUNBOOK.md](docs/RUNBOOK.md).

## Como contribuir

1. Crie uma branch a partir de `develop`: `feat/nome-curto`, `fix/nome-curto` ou `docs/nome-curto`.
2. Use [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/): `feat: ...`, `fix: ...`, `docs: ...`, `test: ...`, `chore: ...`.
3. Abra um Pull Request para `develop`. O CI precisa passar antes do merge.
4. Atualize o [CHANGELOG.md](CHANGELOG.md) e a documentação afetada.

## Documentação

[BUSINESS_CONTEXT](BUSINESS_CONTEXT.md) · [REQUIREMENTS](REQUIREMENTS.md) · [BUSINESS_RULES](BUSINESS_RULES.md) · [FINANCIAL_METHODOLOGY](FINANCIAL_METHODOLOGY.md) · [DATA_DICTIONARY](DATA_DICTIONARY.md) · [ARCHITECTURE](ARCHITECTURE.md) · [SECURITY](SECURITY.md) · [ROADMAP](ROADMAP.md) · [AGENTS](AGENTS.md) · [CHANGELOG](CHANGELOG.md) · [ADRs](docs/adr)
