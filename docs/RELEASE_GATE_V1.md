# Release Gate da v1.0.0 (preparado, NÃO executado)

**Situação em 16/12/2026:** a versão candidata **v1.0.0-rc.1** está em homologação. Produção continua na **v0.5.0**. Este documento lista o que precisa ser verdade antes de publicar a v1.0.0 em produção. Nenhum item abaixo autoriza a publicação: ela depende de autorização específica do proprietário.

## 1. Condições de negócio (bloqueiam a v1.0.0)

| # | Condição | Situação |
|---|---|---|
| N1 | Validação funcional pelo Product Owner (`docs/CHECKLIST_HOMOLOGACAO_EMPRESARIAL.md`) | **Pendente** |
| N2 | Levantamento empresarial real (`docs/GUIA_COLETA_DADOS.md`, `docs/INVENTARIO_DADOS_FINANCEIROS.md`) | **Pendente** |
| N3 | Validação financeira e contábil (`docs/CHECKLIST_VALIDACAO_CONTABIL.md`: regime tributário, rateio, custo efetivo, bonificação H-10) | **Pendente** |
| N4 | Autorização para uso de dados reais | **Não concedida** |
| N5 | Aprovação das 6 migrations (`docs/PLANO_MIGRACAO_PRODUCAO.md`) | **Pendente** |
| N6 | Autorização de publicação em produção | **Não concedida** |

## 2. Condições técnicas (situação na v1.0.0-rc.1)

| # | Verificação | Como conferir | Situação |
|---|---|---|---|
| T1 | CI verde nas 4 verificações obrigatórias | GitHub Actions do PR `develop → main` | A conferir no PR de publicação |
| T2 | Lint, tipos, Vitest (com integração), pgTAP, Playwright, build | `npm run lint`, `typecheck`, `vitest`, `db:test`, `playwright`, `build` | Aprovado (relatório final do projeto) |
| T3 | Conferência financeira independente | `python3 -I scripts/conferencia_financeira.py` + `src/modules/dados/conferencia.integracao.test.ts` | Aprovado (29 de 29) |
| T4 | Integração entre módulos | `src/modules/dados/integracao-modulos.integracao.test.ts` | Aprovado (11 de 11) |
| T5 | Ensaio de importação | `e2e/ensaio-importacao.spec.ts` | Aprovado |
| T6 | Ensaio de implantação (backup, migrations, restauração, compatibilidade) | `scripts/ensaio-implantacao.sh` | Aprovado (local) |
| T7 | Varredura de segredos | Job "Varredura de segredos" | A conferir no PR |
| T8 | Avaliação real da IA (só homologação) | Workflow de homologação com `avaliar_ia=true` | Ver relatório final |

## 3. Configuração de produção (conferir antes do deploy)

- Railway `production`: `APP_ENV=production`, `AI_ENABLED=false`, **sem** `OPENAI_API_KEY`, credenciais Supabase **do projeto de produção**.
- GitHub `production`: Required reviewers ligado; branch `main` somente; segredos exclusivos de produção.
- Nenhum dado fictício: o workflow de produção não executa `supabase/demo/*`.
- Custos da IA: em produção a IA continua desligada. Em homologação, limite por usuário (`AI_LIMITE_USUARIO_HORA`) e orçamento mensal no painel da OpenAI.

## 4. Sequência de publicação (quando autorizada)

1. Backup lógico de produção (`supabase db dump`, esquema e dados) fora do repositório; registrar o SHA-256.
2. Restauração do backup num projeto descartável e conferência das contagens (mesmo roteiro do ensaio local).
3. PR `develop → main`, CI verde, merge.
4. Deploy manual de produção digitando em `confirmar_destrutivas` a lista da seção 3 de `docs/PLANO_MIGRACAO_PRODUCAO.md`.
5. Aprovação manual do ambiente `production`.
6. Smoke tests: `scripts/healthcheck.sh <url> production <projeto> 1.0.0` e `SMOKE_EMAIL=... SMOKE_SENHA=... node scripts/testes/smoke-interface.mjs <url> / /inteligencia/precificacao /inteligencia/dre /cadastros/custos`.
7. Conferência de regressão: Dashboard e Precificação com os mesmos números de antes para os mesmos cadastros.

## 5. Recuperação

- Aplicação com erro e banco íntegro: voltar a imagem na Railway para a anterior. A v0.5.0 foi testada sobre o banco migrado e continua funcionando.
- Banco com problema: restaurar o backup da etapa 1 (procedimento ensaiado).
- Nunca editar migration versionada: correção sempre em migration nova.
