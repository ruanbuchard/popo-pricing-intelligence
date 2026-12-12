# Runbook: operação e recuperação

O que fazer quando algo dá errado. Registre cada incidente no fim deste arquivo.

## Verificar a saúde

- Abra `APP_URL/api/health`. `200` com `"status":"ok"` indica aplicação no ar e configuração completa.
- `503` com `configuracaoPendente` lista as variáveis ausentes ou inválidas no Railway.
- Logs: Railway > serviço `web` > **Deployments > View logs**.

## Deploy falhou

| Etapa que falhou | O que fazer |
| --- | --- |
| CI (lint, testes, build) | Corrigir no branch e abrir novo pull request. Nada foi publicado. |
| `db push --dry-run` | Ler o erro da migration. O banco não foi alterado. |
| `db push` | Ver qual migration falhou no log. Cada migration roda numa transação: a que falhou não fica pela metade. Corrigir com uma **nova** migration. |
| `railway up` | O deploy anterior continua no ar. Rodar o workflow de novo (**Actions > Re-run jobs**). |
| Verificação de saúde | Conferir variáveis no Railway e logs. Se necessário, voltar a aplicação (abaixo). |

## Voltar a aplicação para a versão anterior

1. Railway > serviço `web` > **Deployments**.
2. No deploy anterior que funcionava, menu **⋯ > Redeploy**.
3. Abrir um pull request revertendo o commit problemático (`git revert`), para o Git voltar a refletir o que está no ar.

## Voltar o banco

Migrations **não** são desfeitas apagando arquivos. Para desfazer uma mudança, crie uma nova migration que a reverta, passando pelo fluxo normal (CI, homologação, produção).

Antes de qualquer migration arriscada em produção, faça uma cópia:

```bash
npx supabase db dump --linked -f backup-$(date +%F).sql          # estrutura
npx supabase db dump --linked --data-only -f dados-$(date +%F).sql  # dados
```

Guarde as cópias fora do repositório. O plano gratuito do Supabase não oferece restauração pelo painel.

## Chave vazou

1. Revogue a chave na origem (Supabase **API Keys** ou **Access Tokens**, Railway **Account > Tokens**, OpenAI **API keys**).
2. Gere outra e atualize o cofre (Railway Variables ou GitHub Environment).
3. Rode o deploy de novo para a aplicação pegar o valor novo.
4. Se a chave foi para o Git, apagar o commit não basta: ela já é pública. A revogação é o que resolve.

## Último administrador

O banco impede desativar ou rebaixar o último administrador ativo (erro `P0001`). Para trocar de administrador, promova o novo antes de rebaixar o antigo.

## Desligar a IA

Railway > Variables > `AI_ENABLED=false` e redeploy. O restante do sistema continua funcionando.

## Registro de incidentes

| Data | Ambiente | O que aconteceu | Ação |
| --- | --- | --- | --- |
| — | — | — | — |
