# Segurança

Este documento descreve como o Popô Pricing Intelligence protege dados, chaves e acessos. Vale para os três ambientes: desenvolvimento, homologação (staging) e produção.

## Como relatar um problema

Encontrou uma falha de segurança? Não abra uma issue pública. Envie uma mensagem privada ao mantenedor pelo GitHub (Security > Report a vulnerability).

## Princípios

1. **Menor privilégio.** Cada perfil vê e altera só o que precisa.
2. **O banco decide.** As regras de acesso ficam no PostgreSQL (RLS), e não só na tela. Mesmo que alguém chame a API direto, o banco recusa.
3. **Segredo não entra no código.** Chaves ficam em variáveis de ambiente, nos cofres do GitHub e do Railway.
4. **Ambientes separados.** Desenvolvimento e homologação nunca usam credenciais ou bancos de produção.
5. **Tudo que muda dado sensível fica registrado** na tabela `log_auditoria`, que ninguém consegue editar nem apagar.

## Perfis e permissões (RLS)

| Recurso | admin | gestor | vendedor |
| --- | --- | --- | --- |
| `perfis` | lê e altera todos | lê o próprio | lê o próprio |
| Baterias e fornecedores | lê e altera | lê e altera | não acessa |
| Custos e parâmetros | lê e altera | lê e altera | não acessa |
| Precificação e simulador financeiro | usa | usa | não acessa (tela própria, só comercial) |
| Projeção comercial (`comercial_*`) | executa | executa | executa (só preço, limite, adicional e condições sem taxa) |
| `log_auditoria` | lê | lê | não acessa |
| Exclusão de registros | não há (inativação) | não há | não há |

Situação: as políticas de `perfis` e `log_auditoria` estão **implementadas e testadas** (pgTAP, 12 testes). As demais linhas são **projetadas** e entram nas próximas fases.

Detalhes técnicos:

- RLS ligado em todas as tabelas do schema `public`. Privilégios padrão revogados de `anon`; `authenticated` recebe só o que cada política permite.
- O papel do usuário é lido por `private.papel_atual()`, uma função `SECURITY DEFINER` com `search_path` vazio, chamada como `(select private.papel_atual())` para o Postgres calcular uma vez por consulta.
- O schema `private` não é exposto pela API do Supabase.
- Um gatilho impede remover ou desativar o último administrador ativo.
- O vendedor nunca lê custo, margem nem preço de equilíbrio. Na Fase 06 ele consulta a projeção comercial (funções `comercial_produtos`, `comercial_politica` e `comercial_condicoes`, ver [ADR 0011](docs/adr/0011-projecao-comercial-e-historico.md)), que não tem coluna financeira. A tela do Vendedor no servidor só chama essas funções, então nenhum dado proibido chega ao navegador, nem escondido no HTML. Testes: pgTAP (colunas e privilégios), integração (JSON sem custo) e Playwright (HTML sem custo nem margem).
- F05-R02: `verificar_prontidao_banco()` é executável só por `anon` e `service_role` (revogado de `authenticated` e `PUBLIC`), não tem parâmetros, SQL dinâmico nem escrita e devolve só `true`.

## Chaves e variáveis de ambiente

| Variável | Onde fica | Pode ir ao navegador? |
| --- | --- | --- |
| `APP_ENV` | Railway | sim (não é segredo) |
| `NEXT_PUBLIC_SUPABASE_URL` | Railway | sim |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Railway | sim (protegida pelo RLS) |
| `OPENAI_API_KEY` | Railway | **não**, só servidor |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `RAILWAY_API_TOKEN` | GitHub Environments | **não**, só CI |

Regras:

- Use as chaves novas do Supabase (`publishable` e `secret`). As chaves antigas `anon` e `service_role` estão sendo descontinuadas.
- **Menor privilégio (Fase 04.1):** a aplicação publicada **não usa** `SUPABASE_SECRET_KEY`. Todo acesso passa pela publishable key, pela sessão do usuário e pelo RLS. Se a variável existir no Railway, `/api/ready` mostra um aviso (sem o valor) para que ela seja apagada. Quando alguma função administrativa precisar dela (ex.: convidar usuários pela tela), isso será decidido num ADR, restrito a uma rota de servidor e a administradores.
- As variáveis `NEXT_PUBLIC_*` entram na imagem Docker no build (argumentos `ARG`), porque o Next.js as grava no JavaScript do navegador. Só elas entram. Depois do build, `scripts/verificar-bundle.sh` procura padrões de chave secreta (`sb_secret_`, `sk-`) no resultado e falha o build se achar algum.
- Só variáveis com prefixo `NEXT_PUBLIC_` chegam ao navegador. Nenhum segredo pode ter esse prefixo.
- Arquivos com chaves usam `import "server-only"`, então o build falha se alguém tentar importá-los em código de tela.
- `.env.example` traz só nomes e exemplos falsos. `.env*` está no `.gitignore`.
- O CI roda o **gitleaks** em todo pull request para barrar chaves por engano.
- `/api/health` só diz se o processo está vivo. `/api/ready` informa nomes de variáveis ausentes e se o Supabase responde (com tempo-limite de 3 s), nunca valores nem mensagens de erro detalhadas. A IA não faz parte da prontidão: o sistema financeiro funciona sem ela.
- Se uma chave vazar: revogue no painel de origem, gere outra, atualize o cofre e registre no [RUNBOOK](docs/RUNBOOK.md).

## Autenticação

- Supabase Auth com e-mail e senha.
- Cadastro público **desligado** em staging e produção. Usuários entram por convite do administrador.
- Sessão em cookies `httpOnly`, renovada no servidor pelo `@supabase/ssr`.
- Fase 05: `src/proxy.ts` renova a sessão e manda para `/login` quem não tem sessão (checagem otimista). A autorização de verdade fica no servidor (`exigirUsuario`, que valida o token com `getUser()` e confere o perfil ativo no banco) e na RLS.
- Usuário inativo ou sem perfil é desconectado no login e recebe mensagem clara. Senha errada recebe sempre a mesma mensagem, sem revelar se o e-mail existe.
- Server Actions conferem o papel no servidor antes de gravar, validam a entrada com regras próprias e gravam com o cliente da sessão (chave publicável). A aplicação publicada não usa chave privilegiada.
- O Vendedor não lê custos, despesas, margens, política de preços nem a auditoria: não há política de RLS para ele nessas tabelas, as telas mostram "Acesso restrito" e os testes de integração e de interface conferem consultas diretas.
- `/api/ready` usa só a função `verificar_prontidao_banco()`, liberada para `anon`, que devolve `true` e nenhum dado (REV-05). Por ser um `grant` para `anon`, o detector de migrations sensíveis exige a confirmação do proprietário no deploy de produção.
- Usuários de demonstração com senha conhecida (`supabase/demo/usuarios_locais.sql`) existem **só** no banco local. Em homologação, os usuários são criados pelo painel do Supabase com senhas fortes.

## Migrations e produção

- Só o GitHub Actions aplica migrations nos ambientes remotos. Ninguém roda `db push` à mão.
- Produção exige aprovação manual no GitHub Environment `production` (**Required reviewers**, disponível no plano gratuito para repositório público).
- O workflow de produção só roda a partir da `main`: o job `guarda` falha em qualquer outra branch, inclusive num disparo manual (`workflow_dispatch`), e o deploy tem `if: github.ref == 'refs/heads/main'`. Como segunda camada, o environment deve ter **Deployment branches** restrito a `main`.
- Migrations já versionadas não podem ser alteradas: o CI (`scripts/check-migrations-imutaveis.sh`) falha se um pull request modificar ou apagar uma delas. Mudanças entram como migration nova.
- `scripts/check-destructive-migrations.sh` procura comandos destrutivos (`drop`, `truncate`, `delete`, `update`, `rename`, mudança de tipo), de segurança (`disable row level security`, `drop policy`, `grant` a `anon`/`public`) e trechos que exigem revisão manual (SQL dinâmico, blocos `do`). Um comentário no arquivo **não** autoriza nada. Para publicar uma migration destrutiva em produção, o proprietário dispara o workflow manualmente informando o nome do arquivo em `confirmar_destrutivas` e depois aprova o deploy. A verificação é por padrões de texto, então não substitui a leitura humana da migration.
- Toda migration roda antes em `--dry-run`.

## Inteligência artificial

- A IA **não calcula** preços nem margens. Ela recebe resultados prontos do motor financeiro e só explica.
- Enviamos o mínimo: códigos de bateria, números calculados e status de qualidade. Nada de dados de clientes, e-mails ou chaves.
- A resposta passa por um esquema Zod (Structured Outputs). Fora do formato, é descartada. Referências a indicadores ou produtos que não existem no contexto são removidas; números que não vieram do motor geram aviso na tela, e os valores exibidos nas evidências vêm sempre do contexto oficial.
- A IA não grava dados, não roda SQL, não muda preços, não tem ferramentas e trata a pergunta do usuário e os textos do banco como conteúdo, nunca como instrução (proteção contra prompt injection: marcações delimitadas, `<` e `>` neutralizados na pergunta, regras no prompt versionado).
- Só no servidor (Server Function); a chave `OPENAI_API_KEY` nunca usa `NEXT_PUBLIC_` e não aparece em logs, respostas ou capturas.
- Só Administrador e Gestor. O navegador envia filtros; o servidor monta o contexto com a sessão do usuário (RLS).
- Limites: uma análise por vez por usuário, por hora e por dia, pergunta até 500 caracteres, `max_output_tokens`, tempo-limite e nenhuma nova tentativa automática. Orçamento definido no projeto da OpenAI.
- `store: false` em todas as chamadas. **Não equivale a retenção zero**: a OpenAI pode guardar registros por um período para monitorar abuso. Por isso só dados fictícios.
- Produção só liga a IA com `AI_PRODUCAO_AUTORIZADA=true` (não configurado). Cada ambiente usa a própria chave.
- Desligar `AI_ENABLED` desativa a IA sem afetar o resto do sistema. Detalhes em [docs/OPENAI.md](docs/OPENAI.md).

## Importação de arquivos (Fase 12.1)

- Só Administrador e Gestor, checado no servidor antes de ler o arquivo; RLS na tabela `importacoes`.
- Só `.xlsx`, até 2 MB, com limite de tamanho descompactado (proteção contra arquivo-bomba) e de 1.000 linhas.
- Lidas apenas as partes necessárias do arquivo. Macros (`vbaProject.bin`), DOCTYPE/ENTITY e fórmulas são recusados; nada do arquivo é executado.
- Upload gera só uma prévia, imutável por trigger. A gravação exige confirmação explícita e acontece numa função transacional (`security invoker`), sujeita às mesmas políticas, checks e auditoria dos cadastros.
- Idempotência por hash SHA-256 do arquivo (índice único) e por chave natural de cada registro. A importação nunca sobrescreve registros nem vigências.
- Só a função de gravação controlada marca uma importação como confirmada (gatilho no banco); a API não muda o status direto. Prévias montadas fora do servidor continuam sujeitas a RLS, constraints e gatilhos dos cadastros, então não gravam nada que o perfil não poderia gravar pela tela.
- Referências a bateria ou fornecedor inativo são recusadas na prévia e na confirmação.
- O arquivo original não é guardado. Detalhes em [docs/GUIA_IMPORTACAO.md](docs/GUIA_IMPORTACAO.md).

## IA e dados empresariais reais (Fase 12)

Revisão obrigatória **antes** de qualquer uso da IA com dados reais. Até lá: IA só com dados fictícios, desligada em produção, e nenhum dado real enviado à OpenAI sem autorização explícita do proprietário.

| Tema | Situação atual | Antes de usar dados reais |
|---|---|---|
| Informações enviadas | Indicadores calculados, códigos e qualidade dos dados (contexto oficial do motor) | Revisar o contexto de cada tela e retirar o que não for necessário |
| Minimização | Sem clientes, pessoas, documentos ou transações individuais | Manter; nunca enviar documentos completos |
| Confidencialidade | Dados fictícios | Avaliar se custos e margens reais podem sair da empresa; considerar mascarar fornecedores |
| Dados pessoais | Nenhum no contexto | Confirmar que nomes de usuários e responsáveis não entram no contexto |
| Retenção | `store: false` (não é retenção zero) | Ler a política vigente da OpenAI e avaliar retenção zero, se disponível para a conta |
| Configuração da API | Projeto e chave exclusivos de homologação, permissão só "Request" | Projeto e chave novos e exclusivos de produção, com orçamento próprio |
| Credenciais | Uma chave por ambiente, só no servidor | Rotacionar antes da produção; data de expiração conhecida |
| Acesso | Admin e Gestor; limites por hora e dia | Revisar quem pode usar com dados reais |
| Logs | A chave não é registrada em logs | Conferir nos logs da Railway que perguntas e respostas com dados reais não ficam gravadas |
| Custos e limites | Orçamento definido no projeto da OpenAI | Definir orçamento mensal de produção e alerta |
| Supervisão humana | A IA explica; o gestor decide; evidências conferidas pelo sistema | Manter; registrar na interface que a análise não é decisão |

O motor financeiro funciona sem a OpenAI (`AI_ENABLED=false`): a indisponibilidade da IA não afeta cálculos nem cadastros.

## LGPD

- O MVP usa **somente dados fictícios**. Nenhum dado pessoal de cliente é armazenado.
- Dados pessoais existentes: nome e e-mail dos usuários do sistema, necessários para login e auditoria.
- Antes de usar dados reais, revisar: base legal, prazo de retenção da auditoria e acordo de tratamento com a OpenAI.
