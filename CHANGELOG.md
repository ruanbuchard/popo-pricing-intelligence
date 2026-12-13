# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versões seguem [SemVer](https://semver.org/lang/pt-BR/).

## [Não publicado]

### Fase 05: cadastros, custos e parâmetros financeiros (versão 0.3.0, publicada só em homologação)

- Login e logout com Supabase Auth, sessão renovada pelo `proxy.ts`, rotas protegidas e perfil conferido no servidor. Usuário inativo ou sem perfil não entra.
- Interface com menu lateral, cabeçalho com perfil, ambiente e versão, e aviso permanente de dados fictícios. Telas futuras aparecem como "em desenvolvimento".
- Cadastros de baterias, preços de tabela, fornecedores, histórico de custos (aquisição e reposição separados), tributos, despesas variáveis, despesas fixas, faturamento previsto, condições de pagamento, categorias e regras da bateria usada e política de preços.
- Migration `20261213220000_cadastros_e_parametros.sql`: 13 tabelas com RLS, auditoria, vigência sem sobreposição e custos imutáveis. 33 testes pgTAP novos (51 no total).
- REV-04: números do banco chegam ao motor como texto, sem passar por `number`. Testes de integração contra o Supabase local.
- REV-05: `/api/ready` consulta o banco financeiro com a chave publicável; o healthcheck do deploy confere banco e versão.
- REV-06: regras da bateria usada por categoria, com teste de transações concorrentes.
- Item 13 da auditoria: preço mínimo do Vendedor arredondado para cima (motor 1.2.1).
- Carga de demonstração idempotente, recusada fora de local e homologação.
- 13 testes de interface (Playwright) e capturas em `docs/evidencias/fase-05/`.

### Encerramento da auditoria (REV-01 a REV-03)

- REV-01: rateio pelo faturamento previsto sai no máximo como "estimada", mesmo com dados confirmados.
- REV-02: qualidade padronizada (`Qualidade`) em `calcularPrecos`, `simularDesconto` e `simularBateriaUsada`, com qualidade por indicador. Dado ausente bloqueia só o que depende dele. Campo omitido e campo pendente contam igual no pior status. `simularDesconto` e `simularBateriaUsada` recebem os dados financeiros como `Dado` (com status), não mais como texto solto.
- REV-03: desconto que leva o valor cobrado a R$ 0,00 é recusado (`PRECO_COBRADO_INVALIDO`); limite do Vendedor conferido sobre o valor cobrado; `descontoEfetivo` no resultado.
- Motor na versão 1.2.0. 22 testes novos (130 no total).
- REV-04 a REV-06 registrados como critérios obrigatórios da Fase 05; decisões H-01, H-02, H-04 e H-07 registradas.

### Alterado

- H-02 validada pelo proprietário: desconto só na bateria nova, adicional sem desconto. O motor passa a listar a regra em `regrasAplicadas`, não mais como hipótese.
- H-01 confirmada verbalmente pelo proprietário (recebimento do cartão no dia seguinte, sem antecipação); falta o documento.

## [0.2.0] - 2026-12-12

Fases 04 e 04.1: motor financeiro e correções da auditoria. Publicada em produção em 12/12/2026 (commit `3a10708`).

### Fase 04.1: auditoria técnica e financeira

Corrigido:

- AUD-01: variáveis `NEXT_PUBLIC_*` passadas ao build Docker como `ARG`; `scripts/verificar-bundle.sh` falha o build se achar chave secreta no resultado.
- AUD-02: deploy de produção só a partir da `main` (job `guarda` também no disparo manual); homologação só a partir da `develop`.
- AUD-03: `/api/health` (vivacidade) separado de `/api/ready` (prontidão, com teste do Supabase e tempo-limite de 3 s). A IA não afeta a prontidão.
- AUD-04: motor recusa NaN, Infinity, `number`, datas inexistentes, despesas negativas e percentuais fora da faixa; limite de desconto ausente bloqueia o Vendedor; arredondamento comercial para cima nos preços mínimos.
- AUD-05: `validadeMatematica` separada de `usoEmpresarial`; preço com dado estimado ou fictício nunca sai como definitivo.
- AUD-07: variáveis opcionais vazias contam como ausentes.
- AUD-08: proteção do último administrador cobre exclusão (inclusive em cascata), `truncate` e concorrência (migration nova); aplicação deixa de exigir `SUPABASE_SECRET_KEY`.
- AUD-09: RN-P01 e outras regras não validadas registradas como hipóteses H-01 a H-08; README, ROADMAP e página inicial atualizados.
- AUD-10: verificador de migrations ampliado; comentário não autoriza mais migration destrutiva (exige confirmação no disparo manual); CI impede alterar migration já versionada.

Adicionado:

- AUD-06: simulação da bateria usada (adicional sem devolução, benefício líquido, margem com e sem devolução).

### Adicionado (Fase 04)

- Versão da aplicação lida do `package.json` e exibida em `/api/health` e `/api/ready`.

- Motor financeiro em `src/modules/pricing-engine` com Decimal.js: preços de equilíbrio, preço-alvo, markup, margens, desconto, ponto de equilíbrio, rateio, vigências, qualidade dos dados e memória de cálculo.
- 38 testes do motor cobrindo os casos CT-01 a CT-22.
- Regra de lint que mantém o motor sem banco, rede, tela ou variáveis de ambiente.

## [0.1.0] - 2026-12-12

Fase 03: repositório, ambientes, CI/CD e base do banco. Primeira versão em produção.

### Adicionado

- Projeto Next.js 16 com TypeScript, Tailwind e saída `standalone` para Docker.
- Validação das variáveis de ambiente com Zod (`src/lib/env.ts`) e 5 testes.
- Endpoint `/api/health` que informa ambiente, versão e configuração pendente (na Fase 04.1 dividido em `/api/health` e `/api/ready`).
- Clientes Supabase para servidor e navegador com chave publicável.
- Migration `perfis_e_auditoria`: perfis (admin, gestor, vendedor), RLS, proteção do último administrador e log de auditoria imutável.
- 12 testes pgTAP das políticas de acesso.
- Workflows do GitHub Actions: CI, deploy de homologação e deploy de produção com aprovação.
- Dockerfile multi-estágio e `railway.json`.
- Documentação de negócio, regras, metodologia financeira, dicionário de dados, arquitetura, segurança, roadmap, ADRs, runbook e guia de configuração.

### Alterado

- Deploy na Railway passa a usar token de conta (`RAILWAY_API_TOKEN`) com `--project`, porque o token de projeto exige plano pago.
- Guia de configuração da Railway reescrito com o caminho validado na prática.

[Não publicado]: https://github.com/ruanbuchard/popo-pricing-intelligence/compare/v0.2.0...develop
[0.2.0]: https://github.com/ruanbuchard/popo-pricing-intelligence/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/ruanbuchard/popo-pricing-intelligence/releases/tag/v0.1.0
