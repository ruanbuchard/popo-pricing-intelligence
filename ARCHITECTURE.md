# Arquitetura

**Monólito modular** em Next.js: uma única aplicação, organizada em módulos com fronteiras claras, e um banco PostgreSQL no Supabase. Decisões registradas em [docs/adr](docs/adr).

## Visão geral

```text
Navegador ──> Aplicação Next.js (Railway, Docker)
                ├─ Interface (React, Tailwind)
                ├─ Ações do servidor (validação Zod, perfil)
                ├─ Motor financeiro (TypeScript puro + Decimal.js)   <- única fonte oficial de números
                ├─ Analista de IA (só lê resultados prontos) ──> OpenAI Responses API
                └─ Auditoria e qualidade de dados
              ──> Supabase: Auth + PostgreSQL com RLS

GitHub Actions ──> testes ──> migrations (Supabase CLI) ──> deploy (Railway CLI) ──> /api/ready
```

## Módulos

| Módulo | Responsabilidade | Pode depender de |
| --- | --- | --- |
| `pricing-engine` | Fórmulas, validações, arredondamento e memória de cálculo | Somente Decimal.js |
| `data-quality` | Status dos dados, regra do pior status, lista do que falta | Tipos |
| `catalog` | Baterias e fornecedores | Banco |
| `costs` | Custos de aquisição e reposição | Banco |
| `parameters` | Tributos, despesas, pagamento, rateio, faturamento, política de preço, bateria usada | Banco |
| `pricing` | Busca parâmetros vigentes, chama o motor, grava o retrato | `pricing-engine`, `data-quality`, `parameters`, `costs` |
| `simulations` | Desconto, pagamento e opção sem bateria usada | `pricing-engine`, `pricing` |
| `dashboard` | Indicadores e ranking | `pricing` |
| DRE gerencial (Fase 10) | `pricing-engine/resultado.ts` (DRE, simulação, sensibilidade), `dados/projecoes.ts` (leitura com RLS), `analise/resultado.ts` (orquestração e texto), tela `/inteligencia/dre` | `pricing-engine`, banco |
| Rentabilidade e investimentos (Fase 11) | `pricing-engine/rentabilidade.ts` e `pricing-engine/investimentos.ts` (cálculo), `dados/capital-investimentos.ts` (leitura com RLS), `analise/rentabilidade.ts` (orquestração e texto), `rentabilidade/` (formulários e ações no servidor), telas `/inteligencia/rentabilidade` e `/inteligencia/investimentos` | `pricing-engine`, `dados/projecoes.ts`, banco |
| Cadastro de projeções (Fase 11) | `projecoes/` (validação e ações), funções `salvar_projecao` e `duplicar_projecao` (gravação transacional), dentro da tela da DRE | banco |
| Importação (Fase 12.1) | `importacao/modelos.ts` (modelos e colunas), `importacao/xlsx.ts` (leitura e geração segura de .xlsx), `importacao/validacao.ts` (validação com Decimal.js), `importacao/acoes.ts` (ações no servidor), `dados/importacao.ts` (leitura com RLS), função `confirmar_importacao` (gravação transacional), tela `/administracao/importacao` | `fflate`, `fast-xml-parser`, banco |
| `ia` (`src/modules/ia`) | Contexto com evidências, chamada à OpenAI (Responses API, Structured Outputs), validação e limites. Ver [ADR 0012](docs/adr/0012-analista-ia-openai.md) | `analise` (só leitura), Zod, SDK da OpenAI |
| `audit` | Leitura da auditoria | Banco |
| `auth` | Sessão, perfil e proteção de rotas | Supabase Auth |

Regra de dependência: telas chamam ações do servidor; ações chamam módulos; o `pricing-engine` não conhece banco, tela nem rede.

## Estrutura de pastas

```text
src/
  app/                 telas e rotas (App Router); api/health e api/ready
  modules/             um diretório por módulo
  lib/                 env.ts (variáveis validadas), supabase/ (clientes), decimal.ts
supabase/
  migrations/          alterações do banco, em ordem
  tests/database/      testes pgTAP das políticas de RLS
scripts/               healthcheck, checagem de migrations destrutivas, dados sintéticos
docs/adr/              decisões de arquitetura
.github/workflows/     CI e deploys
```

## Fluxos

**Simulação do Gestor:** tela → ação do servidor (Zod + perfil) → `pricing` busca parâmetros vigentes com a sessão do usuário (RLS) → `pricing-engine` calcula → tela exibe valores arredondados → opcionalmente o `ai-analyst` interpreta.

**Simulação do Vendedor:** lê `tabela_precos_vendedor` e o servidor compara o desconto pedido com o desconto máximo já calculado. Nenhum custo passa por ele.

## Ambientes e entrega

| Ambiente | Branch | Banco | Aplicação | Publicação |
| --- | --- | --- | --- | --- |
| Desenvolvimento | feature | Supabase local | Local | Não publica |
| Homologação | `develop` | Projeto Supabase próprio | Railway `staging` | Automática após o CI |
| Produção | `main` | Outro projeto Supabase | Railway `production` | Com aprovação manual |

O GitHub Actions é o único orquestrador: aplica migrations com `supabase db push --remote` e só depois publica com `railway up`. O autodeploy da Railway e a integração Git do Supabase ficam desligados para não haver caminhos concorrentes. A Railway só troca o tráfego quando `/api/ready` responde 200 (`railway.json`). Depois do deploy, o pipeline confere `/api/ready` e verifica se a aplicação aponta para o mesmo projeto Supabase que recebeu as migrations.

**Disponibilidade e prontidão.** `/api/health` só diz que o processo está no ar, sem consultar nada. `/api/ready` valida a configuração e consulta o Supabase com tempo limite de 3 segundos. A OpenAI não entra na prontidão: sem IA, a parte financeira continua funcionando.

## Versões

Node.js 24 (LTS), Next.js 16.5.1, React 19.3.1, TypeScript 5.9, Tailwind CSS 4, Zod 4, Decimal.js 10, Supabase CLI 3, Vitest 5. Versões exatas em `package.json` e `package-lock.json`.
