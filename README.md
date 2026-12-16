# Popô Pricing Intelligence

Plataforma de inteligência financeira para formação de preços e análise de rentabilidade de baterias, com um analista financeiro de IA que interpreta resultados calculados pelo sistema.

> **Dados fictícios.** Este MVP usa somente dados sintéticos. Nenhum número do sistema representa custos, preços, alíquotas, taxas ou o regime tributário reais da Popô Baterias.

**O código calcula. Os dados fundamentam. A inteligência artificial interpreta. O gestor decide.**

![Dashboard gerencial](docs/evidencias/fase-09/02-dashboard.jpg)

## Sumário

[Problema](#o-problema-empresarial) · [Contexto](#contexto-da-popô-baterias) · [Objetivo](#objetivo-do-produto) · [Funcionalidades](#funcionalidades) · [Arquitetura](#arquitetura) · [Stack](#stack-tecnológica) · [Motor financeiro](#motor-financeiro) · [IA](#integração-com-a-openai) · [Segurança](#segurança) · [Testes](#estratégia-de-testes) · [CI/CD e ambientes](#cicd-e-ambientes) · [Telas](#capturas-das-interfaces) · [Limitações](#limitações) · [Roadmap](#roadmap) · [Rodar localmente](#como-rodar-localmente)

## O problema empresarial

Em uma revenda de baterias, o preço de venda costuma nascer do custo de compra mais uma margem "de cabeça". O que fica de fora é justamente o que decide se a venda dá resultado: tributos sobre a venda, comissão, garantia, a taxa da maquininha (que muda do PIX para o crédito em 10x), a parte das despesas fixas que cada venda precisa cobrir e a margem que o dono quer obter. Um desconto de 10% parece pequeno, mas pode consumir mais da metade da margem de contribuição.

Sem esses números, o gestor não sabe quais produtos estão abaixo do equilíbrio, quanto reajustar, nem quanto um desconto ou uma forma de pagamento custa de verdade.

## Contexto da Popô Baterias

A Popô Baterias revende baterias automotivas e de motos. O MVP foi construído para o proprietário e o gestor financeiro e usa um catálogo fictício de 10 baterias, 3 fornecedores e 6 modalidades de recebimento, com custos, tributos e despesas inventados para demonstração. O sistema não é ERP, PDV, sistema de vendas, estoque ou contabilidade.

## Objetivo do produto

Dar ao gestor, para cada bateria, o preço que cobre os custos, o preço que atinge a meta de rentabilidade e o efeito de descontos e formas de pagamento, sempre mostrando a qualidade do dado por trás de cada número. A visão de longo prazo é um **CFO Digital** para pequenas e médias empresas (ver [ROADMAP.md](ROADMAP.md)).

## Funcionalidades

| Módulo | O que faz |
| --- | --- |
| Dashboard | 6 indicadores, 4 gráficos, ranking de atenção financeira, central de riscos e filtros por data, modalidade, base de custo, categoria e fornecedor |
| Precificação | Limite de cobertura dos custos variáveis, equilíbrio operacional estimado, preço-alvo, markup, margem de contribuição e reajuste necessário, com memória de cálculo |
| Preço por modalidade | Tabela de preços para PIX, débito, crédito à vista e parcelado: mesmo custo e mesma meta, muda só a taxa |
| Simulador financeiro | Desconto ou preço negociado, impacto na margem, volume adicional necessário e comparação entre modalidades |
| DRE gerencial (v0.10.0) | Projeção mensal do segmento: receita, CMV, lucro bruto, margem de contribuição global, despesas fixas, resultado operacional, ponto de equilíbrio e margem de segurança; cadastro de projeções, simulador empresarial, 8 cenários de sensibilidade e grau de alavancagem operacional |
| Rentabilidade (v0.11.0) | Capital operacional informado (por componente ou consolidado), margem operacional, giro do capital e retorno operacional sobre o capital, ligado à DRE do mesmo mês |
| ROI e investimentos (v0.11.0) | Projetos com fluxo de caixa incremental: ROI, payback simples e descontado, VPL, TIR, comparação de projetos e sensibilidade |
| Analista IA | Diagnóstico do catálogo, de um produto, de uma simulação, da DRE projetada, da rentabilidade ou de investimentos, com perguntas rápidas ou personalizadas |
| Cadastros | Baterias, fornecedores, histórico de custos (consolidado ou com custo efetivo detalhado), tributos, despesas variáveis (percentuais, em reais por unidade e financeiras), despesas fixas e faturamento, metas de rentabilidade, todos com vigência e qualidade do dado |
| Administração | Perfis (Administrador, Gestor, Vendedor restrito), trilha de auditoria e central de importação controlada por planilha Excel (v0.12.0: prévia, validação, duplicidades, confirmação explícita) |

Cada dado tem uma qualidade (confirmada, estimada, pendente, fictícia). Dado ausente nunca vira zero: o produto aparece como pendente e nenhum preço é apresentado como definitivo.

## Arquitetura

```
Navegador ──► Next.js (Server Components e Server Functions)
                 ├─ Motor financeiro (TypeScript puro + Decimal.js)
                 ├─ Supabase (PostgreSQL, Auth, Row Level Security)
                 └─ Módulo de IA (só no servidor)
                       ├─ monta o contexto com resultados do motor
                       ├─ OpenAI Responses API + Structured Outputs
                       └─ valida a resposta contra as evidências oficiais
```

- O motor financeiro (`src/modules/pricing-engine`) não acessa banco, rede ou tela: recebe dados e devolve resultados. Isso o torna testável com valores calculados à parte.
- O banco aplica as permissões por linha (RLS) para cada perfil. A aplicação nunca usa chave de administrador do banco.
- A IA recebe apenas resultados prontos, nunca acesso ao banco.

Decisões registradas em [ARCHITECTURE.md](ARCHITECTURE.md) e em 12 ADRs em [docs/adr](docs/adr).

## Stack tecnológica

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Zod, Decimal.js, Recharts, Supabase (PostgreSQL, Auth, RLS), OpenAI (Responses API), Vitest, pgTAP, Playwright, Docker, GitHub Actions e Railway.

## Motor financeiro

- Todo cálculo usa `Decimal.js`, sem `number` para dinheiro. Arredondamento só na exibição; preços praticados arredondam para cima até o centavo.
- Fórmulas e exemplos estão em [FINANCIAL_METHODOLOGY.md](FINANCIAL_METHODOLOGY.md). Exemplo com a VOL-60 (fictícia): custo R$ 350,00, preço de tabela R$ 500,00, preço-alvo R$ 588,24 e reajuste necessário de 17,65%.
- Margem de contribuição não é lucro, e o resultado operacional estimado não é lucro contábil: a tela e a IA deixam isso explícito.
- Cada versão do motor é registrada (atual: 1.6.0).

## Integração com a OpenAI

O analista financeiro **interpreta**; não calcula, não grava e não roda SQL. O sistema funciona inteiro com a IA desligada.

- **Context Engineering:** o servidor monta um contexto mínimo com cerca de 100 indicadores oficiais, cada um com id estável (ex.: `produto.VOL-60.precoAlvo`), natureza (fato simulado, estimativa, premissa) e qualidade. Hipóteses, pendências e alertas também têm id. O navegador só envia filtros; nunca números.
- **Structured Outputs:** a resposta segue um esquema Zod (resumo, fatos, estimativas, hipóteses, riscos, oportunidades, recomendações priorizadas, dados a levantar e limitações). Resposta fora do formato é descartada.
- **Validação de evidências:** referências e produtos inexistentes são descartados; fatos sem indicador oficial vão para "Afirmações não validadas"; riscos e recomendações mostram se estão fundamentados em indicadores ou condicionados a hipóteses; cada número precisa vir das evidências citadas pelo próprio item, ou é retirado do texto. Os valores exibidos vêm sempre do motor.
- **Controles:** `store: false`, sem ferramentas, prompt versionado (`analista-financeiro-v1.1.0`), 1 análise por vez, limites por usuário e por dia, timeout, mensagens claras para indisponibilidade e orçamento esgotado. A IA fica desativada em produção.
- **Avaliação real:** 8 casos de avaliação rodados contra a API em homologação, por um workflow manual.

Detalhes em [docs/OPENAI.md](docs/OPENAI.md) e no [ADR 0012](docs/adr/0012-analista-ia-openai.md). Essas camadas reduzem, mas não eliminam, riscos de alucinação e de prompt injection.

![Analista IA](docs/evidencias/fase-09/14-analista-dashboard.jpg)

## Segurança

- Autenticação pelo Supabase Auth; autorização por perfil no servidor e por RLS no banco, com testes pgTAP.
- Segredos só nos cofres do GitHub e da Railway; nenhum segredo com prefixo `NEXT_PUBLIC_`; código que usa segredo importa `server-only`. O CI varre o bundle do navegador em busca de chaves.
- Ambientes separados: cada um tem seu banco, suas chaves e sua chave da OpenAI (só homologação).
- Migrations destrutivas bloqueadas em produção sem confirmação digitada do proprietário; deploy de produção com aprovação manual.

Mais em [SECURITY.md](SECURITY.md).

## Estratégia de testes

| Camada | Ferramenta | O que cobre |
| --- | --- | --- |
| Unitários | Vitest | Motor financeiro com valores calculados à parte, validação, IA com provedores simulados |
| Integração | Vitest + Supabase local | Carregamento de dados reais do banco local e montagem do contexto da IA |
| Banco | pgTAP | RLS, perfis, vigências, proteção do último administrador |
| Interface | Playwright | Fluxos de login, cadastros, precificação, simulador, dashboard e analista (IA simulada) |
| Avaliação de IA | Vitest + OpenAI | 21 casos reais em homologação, disparados manualmente |

Quantidade de testes é um indicador, não a medida da qualidade: os números de cada versão estão nos relatórios de fase.

## CI/CD e ambientes

| Ambiente | Branch | Banco | Aplicação | IA |
| --- | --- | --- | --- | --- |
| Desenvolvimento | feature branches | Supabase local | Local | Simulada |
| Homologação | `develop` | Supabase de homologação | Railway `staging` | OpenAI (real) |
| Produção | `main` | Supabase de produção | Railway `production`, aprovação manual | Desativada |

Todo Pull Request roda lint, tipos, testes unitários e de integração, pgTAP, Playwright, build e varredura do bundle. O merge na `develop` publica a homologação; a `main` só publica após aprovação manual. Passo a passo em [docs/SETUP.md](docs/SETUP.md); recuperação e rollback em [docs/RUNBOOK.md](docs/RUNBOOK.md).

## Capturas das interfaces

| | |
| --- | --- |
| ![Precificação](docs/evidencias/fase-09/11-precificacao-vol60.jpg) | ![Simulador](docs/evidencias/fase-09/12-simulador-desconto-10.jpg) |
| Precificação da VOL-60 por modalidade | Simulador com desconto de 10% |
| ![Despesas variáveis](docs/evidencias/fase-09/07-despesas-variaveis.jpg) | ![Pergunta personalizada](docs/evidencias/fase-09/17-pergunta-personalizada.jpg) |
| Despesas variáveis operacionais e financeiras | Pergunta personalizada ao analista |

As capturas são do ambiente local com IA simulada. O roteiro completo de 18 fluxos está em [docs/evidencias/fase-09](docs/evidencias/fase-09).

## Limitações

- Dados fictícios: nenhum resultado vale como decisão real antes da Fase 12 (implantação com dados reais).
- Sem DRE, lucro líquido, faturamento realizado, volumes vendidos, ROI ou payback (planejados nas Fases 10 e 11).
- Efeitos econômicos de baterias usadas não estão incorporados.
- Os limites de uso da IA ficam na memória do servidor e zeram quando a aplicação reinicia; o teto real de gasto é o orçamento do projeto na OpenAI.
- A validação de evidências reduz, mas não elimina, respostas incorretas da IA.
- Hospedagem em planos de teste ou gratuitos: disponibilidade não garantida.

## Roadmap

| Fase | Situação |
| --- | --- |
| 00 a 07 — Planejamento, motor, cadastros, precificação, simulador, dashboard | Concluídas, em produção (v0.5.0) |
| 08 — Analista financeiro com OpenAI | Concluída em homologação (v0.6.0) |
| 09 — Homologação final do MVP | Concluída: MVP demonstrável v0.9.0 em homologação (pré-release) |
| 10 — DRE gerencial e lucratividade | Concluída em homologação (v0.10.0) |
| 11 — Rentabilidade, ROI e investimentos | Concluída em homologação (v0.11.0) |
| 12.1 — Preparação para implantação (importação, inventário, planos) | Concluída em homologação (v0.12.0), só com dados fictícios |
| 12.2 a 12.5 — Ensaio técnico (base demonstrativa, conferência financeira, ensaio de importação e de implantação) | Concluído em homologação como **v1.0.0-rc.1**, só com dados fictícios |
| Levantamento real, validação contábil, importação real e implantação em produção | Pendentes; dependem do PO, da contabilidade e de autorização específica |

A v1.0.0 só será declarada depois das condições de [docs/RELEASE_GATE_V1.md](docs/RELEASE_GATE_V1.md). Detalhes em [ROADMAP.md](ROADMAP.md).

## Como rodar localmente

Pré-requisitos: Node.js 24 (veja `.nvmrc`) e Docker em execução.

```bash
npm ci                    # instala exatamente as versões do package-lock.json
cp .env.example .env.local
npm run db:start          # sobe o Supabase local e aplica as migrations
npm run dev               # http://localhost:3000
```

Depois de `npm run db:start`, copie a URL e a chave publicável exibidas para o `.env.local`.

| Comando | O que faz |
| --- | --- |
| `npm run lint` | Verifica o estilo e erros comuns do código |
| `npm run typecheck` | Confere os tipos do TypeScript |
| `npm test` | Roda os testes unitários (Vitest) |
| `npm run build` | Gera a versão de produção |
| `npm run db:reset` | Recria o banco local a partir das migrations |
| `npm run db:test` | Roda os testes do banco (pgTAP) |

## Como contribuir

1. Crie uma branch a partir de `develop`: `feat/nome-curto`, `fix/nome-curto` ou `docs/nome-curto`.
2. Use [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/).
3. Abra um Pull Request para `develop`. O CI precisa passar antes do merge.
4. Atualize o [CHANGELOG.md](CHANGELOG.md) e a documentação afetada.

## Documentação

[Roteiro de demonstração](docs/DEMO_SCRIPT.md) · [Guia técnico do Product Owner](docs/GUIA_TECNICO_PRODUCT_OWNER.md) · [BUSINESS_CONTEXT](BUSINESS_CONTEXT.md) · [REQUIREMENTS](REQUIREMENTS.md) · [BUSINESS_RULES](BUSINESS_RULES.md) · [FINANCIAL_METHODOLOGY](FINANCIAL_METHODOLOGY.md) · [DATA_DICTIONARY](DATA_DICTIONARY.md) · [ARCHITECTURE](ARCHITECTURE.md) · [SECURITY](SECURITY.md) · [OPENAI](docs/OPENAI.md) · [ROADMAP](ROADMAP.md) · [AGENTS](AGENTS.md) · [CHANGELOG](CHANGELOG.md) · [ADRs](docs/adr)
