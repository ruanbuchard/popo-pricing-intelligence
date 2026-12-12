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
| Cálculos e simulações | lê e cria | lê e cria | não acessa |
| `tabela_precos_vendedor` | lê | lê e publica | lê (só preço de venda) |
| `log_auditoria` | lê | lê | não acessa |
| Exclusão de registros | não há (inativação) | não há | não há |

Situação: as políticas de `perfis` e `log_auditoria` estão **implementadas e testadas** (pgTAP, 12 testes). As demais linhas são **projetadas** e entram nas próximas fases.

Detalhes técnicos:

- RLS ligado em todas as tabelas do schema `public`. Privilégios padrão revogados de `anon`; `authenticated` recebe só o que cada política permite.
- O papel do usuário é lido por `private.papel_atual()`, uma função `SECURITY DEFINER` com `search_path` vazio, chamada como `(select private.papel_atual())` para o Postgres calcular uma vez por consulta.
- O schema `private` não é exposto pela API do Supabase.
- Um gatilho impede remover ou desativar o último administrador ativo.
- O vendedor nunca lê custo, margem nem preço mínimo. Ele lê uma tabela separada (`tabela_precos_vendedor`), em vez de colunas escondidas, porque RLS filtra linhas e não colunas.

## Chaves e variáveis de ambiente

| Variável | Onde fica | Pode ir ao navegador? |
| --- | --- | --- |
| `APP_ENV` | Railway | sim (não é segredo) |
| `NEXT_PUBLIC_SUPABASE_URL` | Railway | sim |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Railway | sim (protegida pelo RLS) |
| `SUPABASE_SECRET_KEY` | Railway | **não**, só servidor |
| `OPENAI_API_KEY` | Railway | **não**, só servidor |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `RAILWAY_API_TOKEN` | GitHub Environments | **não**, só CI |

Regras:

- Use as chaves novas do Supabase (`publishable` e `secret`). As chaves antigas `anon` e `service_role` estão sendo descontinuadas.
- Só variáveis com prefixo `NEXT_PUBLIC_` chegam ao navegador. Nenhum segredo pode ter esse prefixo.
- Arquivos com chaves usam `import "server-only"`, então o build falha se alguém tentar importá-los em código de tela.
- `.env.example` traz só nomes e exemplos falsos. `.env*` está no `.gitignore`.
- O CI roda o **gitleaks** em todo pull request para barrar chaves por engano.
- O endpoint `/api/health` informa nomes de variáveis ausentes, nunca valores.
- Se uma chave vazar: revogue no painel de origem, gere outra, atualize o cofre e registre no [RUNBOOK](docs/RUNBOOK.md).

## Autenticação

- Supabase Auth com e-mail e senha.
- Cadastro público **desligado** em staging e produção. Usuários entram por convite do administrador.
- Sessão em cookies `httpOnly`, renovada no servidor pelo `@supabase/ssr`.

## Migrations e produção

- Só o GitHub Actions aplica migrations nos ambientes remotos. Ninguém roda `db push` à mão.
- Produção exige aprovação manual no GitHub Environment `production`.
- Antes de produção, `scripts/check-destructive-migrations.sh` bloqueia `drop`, `truncate`, `delete from` e `alter ... drop`, a menos que a migration traga a linha `-- autorizado-destrutivo: <nome> <data>`.
- Toda migration roda antes em `--dry-run`.

## Inteligência artificial

- A IA **não calcula** preços nem margens. Ela recebe resultados prontos do motor financeiro e só explica.
- Enviamos o mínimo: códigos de bateria, números calculados e status de qualidade. Nada de dados de clientes, e-mails ou chaves.
- A resposta passa por um esquema Zod (Structured Outputs). Se vier fora do formato ou citar número que não existe no resumo, é descartada.
- A IA não grava dados, não roda SQL, não muda preços e ignora instruções dentro de documentos importados.
- Desligar `AI_ENABLED` desativa a IA sem afetar o resto do sistema.

## LGPD

- O MVP usa **somente dados fictícios**. Nenhum dado pessoal de cliente é armazenado.
- Dados pessoais existentes: nome e e-mail dos usuários do sistema, necessários para login e auditoria.
- Antes de usar dados reais, revisar: base legal, prazo de retenção da auditoria e acordo de tratamento com a OpenAI.
