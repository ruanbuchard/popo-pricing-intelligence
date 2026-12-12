# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versões seguem [SemVer](https://semver.org/lang/pt-BR/).

## [Não publicado]

### Adicionado (Fase 04)

- Motor financeiro em `src/modules/pricing-engine` com Decimal.js: preços de equilíbrio, preço-alvo, markup, margens, desconto, ponto de equilíbrio, rateio, vigências, qualidade dos dados e memória de cálculo.
- 38 testes do motor cobrindo os casos CT-01 a CT-22.
- Regra de lint que mantém o motor sem banco, rede, tela ou variáveis de ambiente.

### Adicionado

- Projeto Next.js 16 com TypeScript, Tailwind e saída `standalone` para Docker.
- Validação das variáveis de ambiente com Zod (`src/lib/env.ts`) e 5 testes.
- Endpoint `/api/health` que informa ambiente, versão e configuração pendente.
- Clientes Supabase para servidor e navegador com chave publicável.
- Migration `perfis_e_auditoria`: perfis (admin, gestor, vendedor), RLS, proteção do último administrador e log de auditoria imutável.
- 12 testes pgTAP das políticas de acesso.
- Workflows do GitHub Actions: CI, deploy de homologação e deploy de produção com aprovação.
- Dockerfile multi-estágio e `railway.json`.
- Documentação de negócio, regras, metodologia financeira, dicionário de dados, arquitetura, segurança, roadmap, ADRs, runbook e guia de configuração.

### Alterado

- Deploy na Railway passa a usar token de conta (`RAILWAY_API_TOKEN`) com `--project`, porque o token de projeto exige plano pago.
- Guia de configuração da Railway reescrito com o caminho validado na prática.
