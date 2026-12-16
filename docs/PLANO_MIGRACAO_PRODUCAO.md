# Plano de migração da produção (v0.5.0 → versão empresarial)

**Situação:** planejamento. Nenhuma migration foi executada em produção nesta etapa (F11-R05). A publicação depende do Release Gate e de autorização específica do proprietário.

- Produção hoje: **v0.5.0** (commit `c7b0c7b`), sem IA e sem dados fictícios.
- Última migration aplicada em produção: `20261214200000_projecao_comercial_vendedor.sql`.

## 1. Migrations pendentes (revisão F11-R05, atualizada na v1.0.0-rc.1: 6 arquivos)

| Migration | O que faz | Tabelas | Permissões e RLS | Comandos sensíveis | Confirmação digitada |
|---|---|---|---|---|---|
| `20261216100000_fase10_custo_efetivo_e_projecoes.sql` | Componentes do custo efetivo; despesas variáveis em R$; projeções da DRE | Altera `custos_aquisicao` (8 colunas **opcionais** + checks); cria `despesas_variaveis_unitarias`, `projecoes_resultado`, `projecao_itens`, `projecao_modalidades` | RLS em todas; leitura autenticada conforme perfil; escrita admin/gestor; 14 políticas | Nenhum DELETE/UPDATE de dados | Não |
| `20261217100000_fase11_projecoes_transacionais.sql` | Funções `salvar_projecao` e `duplicar_projecao` (gravam cabeçalho e itens numa transação) | — | `security invoker` (respeitam RLS); execute só para `authenticated` | `update` do cabeçalho e `delete` dos itens **da própria projeção** dentro das funções | **Sim** (o verificador marca) |
| `20261217120000_fase11_capital_e_investimentos.sql` | Capital operacional e investimentos com fluxos | Cria `capital_operacional`, `investimentos`, `investimento_fluxos` | RLS em todas; 10 políticas; função `salvar_investimento` (invoker) | `update` do investimento e `delete` dos fluxos **do próprio investimento** dentro da função | **Sim** |
| `20261218100000_fase12_central_importacao.sql` | Central de importação | Cria `importacoes`; adiciona `importacao_id` (opcional) em 9 cadastros | RLS; prévia imutável por trigger; função `confirmar_importacao` (invoker) | `update` do status da própria importação | **Sim** |
| `20261218120000_fase12_confirmacao_referencias_ativas.sql` | Substitui `confirmar_importacao` (exige bateria e fornecedor ativos) e cria gatilho que só deixa a função confirmar | Nenhuma tabela ou coluna alterada | Mesmas permissões; gatilho novo em `importacoes` | `update` do status da própria importação, dentro da função | **Sim** |
| `20261219100000_fase12_previa_consistente_no_banco.sql` | Gatilho que confere no banco a prévia de importação (contagens × linhas; números e datas no formato do servidor) | Nenhuma tabela ou coluna alterada | Função em `private`; gatilho `before insert` em `importacoes` | Nenhum | Não |

### Conclusões da revisão

- **Todas são aditivas.** Nenhuma tabela, coluna, constraint, política ou dado existente é removido ou reescrito pela migration em si.
- Os comandos DELETE/UPDATE apontados pelo verificador estão **dentro de funções** e só agem quando um usuário autorizado salva o próprio registro. Eles não rodam na aplicação da migration. Mesmo assim, a confirmação digitada continua obrigatória, como manda a regra do projeto.
- Os novos checks de `custos_aquisicao` valem só para as novas colunas, que entram vazias (`null`) nos registros atuais: os dados de produção passam.
- **Dependências:** as migrations devem ser aplicadas em ordem (a Fase 11 usa as tabelas da Fase 10; a Fase 12 referencia os cadastros da Fase 05). O Supabase CLI já aplica em ordem de nome.
- **Compatibilidade com a v0.5.0:** a aplicação antiga não lê as tabelas novas e ignora colunas extras. Se for preciso voltar a imagem para a v0.5.0 depois das migrations, ela continua funcionando.

## 2. Antes do deploy

1. **Backup lógico** do banco de produção (schema + dados) com `supabase db dump` (dois arquivos: `--schema-only` e `--data-only`), guardado fora do repositório, com acesso só do proprietário. Conferir também o backup diário do plano Supabase.
2. **Teste de restauração:** restaurar o dump num projeto descartável (nunca em homologação com credenciais de produção) e conferir contagem de linhas das tabelas principais.
3. **Ensaio:** aplicar as 6 migrations sobre a cópia restaurada e rodar os testes pgTAP e os smoke tests contra ela.
4. **Configurações de produção** (Railway e GitHub, ambiente `production`): `AI_ENABLED=false`; sem `OPENAI_API_KEY`; `APP_ENV=production`; credenciais exclusivas de produção. Nenhum dado fictício é carregado em produção (o workflow de produção não executa o script de demonstração).
5. **Janela:** horário de baixo uso, com o proprietário disponível.

## 3. Deploy

1. PR `develop → main` com CI verde (4 verificações obrigatórias).
2. Merge e disparo manual do deploy de produção, digitando em `confirmar_destrutivas` exatamente:
   `20261217100000_fase11_projecoes_transacionais.sql,20261217120000_fase11_capital_e_investimentos.sql,20261218100000_fase12_central_importacao.sql,20261218120000_fase12_confirmacao_referencias_ativas.sql`
3. Aprovação manual do ambiente `production` (Required reviewers).

## 4. Depois do deploy (smoke tests)

- `/api/health` responde `ok`; `/api/ready` responde `pronto` com a versão nova e `ia` desligada.
- Login de administrador; menu completo; telas novas abrem vazias, sem erro.
- Dashboard e Precificação mostram os mesmos números de antes para os mesmos cadastros (validação financeira de regressão).
- Auditoria registra uma alteração de teste (desfeita em seguida).

## 5. Recuperação

| Situação | Ação |
|---|---|
| Aplicação com erro, banco íntegro | Reverter o deploy na Railway para a imagem anterior (compatível, ver seção 1). |
| Migration falhou no meio | O Supabase CLI aplica cada arquivo numa transação, então o arquivo com falha não deve ficar pela metade (confirmar no ensaio da seção 2). Corrigir em nova migration; nunca editar a já versionada. Se necessário, restaurar o backup. |
| Dados corrompidos | Restaurar o backup lógico da seção 2 (procedimento ensaiado antes). |

## 6. Ensaio executado (Fase 12.5, v1.0.0-rc.1, banco local com dados fictícios)

Script versionado: `scripts/ensaio-implantacao.sh`. Resultado em 16/12/2026:

- Banco local recriado na versão de produção (`20261214200000`), com operação fictícia digitada (fornecedor, bateria, custo com 4 casas, preço, despesa fixa, tributo, 4 usuários).
- Backup `pg_dump` completo (598 KB) com SHA-256 registrado; contagem das 15 tabelas.
- Verificador de migrations sensíveis **bloqueou** o lote sem a confirmação digitada (mesmo comportamento do deploy de produção).
- 6 migrations aplicadas em ordem, sem erro. 15 tabelas preexistentes com as mesmas contagens; 8 tabelas novas; 0 tabelas sem RLS; custo `351.2345` preservado; prontidão do banco (papel `anon`) = `true`.
- **Compatibilidade:** a aplicação **v0.5.0** (commit `c7b0c7b`) rodou sobre o banco já migrado: `/api/ready` pronto e 6 telas sem erro. A **v1.0.0-rc.1** sobre o mesmo banco (sem dados de demonstração): 8 telas sem erro, IA desligada.
- **Restauração** do backup num banco isolado (`ensaio_restauracao`): as 15 tabelas com as mesmas contagens e o mesmo valor de custo. Os 33 avisos do `pg_restore` são de objetos internos do Supabase (privilégios padrão, vault, realtime), não de dados.
- Limite do ensaio: é local (Docker). A restauração real de produção deve usar um projeto Supabase descartável, com o dump feito por `supabase db dump`.

## 7. Segregação

- Homologação e produção usam projetos Supabase, serviços Railway e ambientes GitHub separados, cada um com suas credenciais.
- Dados reais, quando autorizados, nunca vão para homologação com as credenciais de produção, e dados fictícios nunca vão para produção.
