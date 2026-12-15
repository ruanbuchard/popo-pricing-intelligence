# Runbook: operação e recuperação

O que fazer quando algo dá errado. Registre cada incidente no fim deste arquivo.

## Verificar a saúde

- `APP_URL/api/health` (vivacidade): `200` com `"status":"ok"` indica só que o processo está no ar.
- `APP_URL/api/ready` (prontidão): `200` com `"status":"pronto"` indica configuração completa e Supabase respondendo. É o endereço que a Railway e o deploy verificam.
- `503` em `/api/ready`: `configuracaoPendente` lista variáveis ausentes ou inválidas; `dependencias.supabase` diz se o Supabase está `indisponivel` ou com `tempo_esgotado`; `dependencias.banco` (REV-05) diz se a consulta ao banco financeiro falhou, por exemplo porque a migration da Fase 05 ainda não foi aplicada.
- O deploy também confere se `versao` em `/api/ready` é a do `package.json`. Se a Railway ainda servir a versão anterior, o healthcheck tenta de novo por até 5 minutos.
- `avisos` em `/api/ready` não derrubam o sistema, mas devem ser resolvidos (ex.: apagar `SUPABASE_SECRET_KEY` do Railway).
- `ia` aparece só como informação: com a IA fora do ar, o sistema continua `pronto`.
- Logs: Railway > serviço `web` (homologação) ou `grand-cooperation` (produção) > **Deployments > View logs**.

## Deploy falhou

| Etapa que falhou | O que fazer |
| --- | --- |
| CI (lint, testes, build) | Corrigir no branch e abrir novo pull request. Nada foi publicado. |
| `db push --dry-run` | Ler o erro da migration. O banco não foi alterado. |
| `db push` | Ver qual migration falhou no log. Cada migration roda numa transação: a que falhou não fica pela metade. Corrigir com uma **nova** migration. |
| `railway up` | O deploy anterior continua no ar. Rodar o workflow de novo (**Actions > Re-run jobs**). |
| Verificação de saúde | Conferir variáveis no Railway e logs. Se necessário, voltar a aplicação (abaixo). |

## Migration destrutiva em produção

O deploy de produção para se encontrar comando destrutivo numa migration pendente. Para liberar:

1. Leia a migration e o resumo do job (lista das migrations pendentes e o que foi encontrado).
2. Faça a cópia do banco (seção "Voltar o banco").
3. Em **Actions > Deploy produção > Run workflow**, escolha a branch `main` e preencha `confirmar_destrutivas` com o nome exato do arquivo (vários separados por vírgula).
4. Aprove o deploy em **Review deployments**.

Só o proprietário faz esse disparo. Comentários dentro da migration não liberam nada.

## Voltar a aplicação para a versão anterior

1. Railway > serviço `web` (homologação) ou `grand-cooperation` (produção) > **Deployments**.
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

O banco impede desativar, rebaixar ou apagar o último administrador ativo, inclusive quando o usuário é apagado em `auth.users` (exclusão em cascata), por `truncate` e por duas alterações simultâneas (erro `P0001`). Para trocar de administrador, promova o novo antes de rebaixar o antigo.

## Desligar a IA

Railway > Variables > `AI_ENABLED=false` e redeploy. O restante do sistema continua funcionando.

## Analista de IA: saldo, limite ou indisponibilidade

- Logs da Railway: procure `"evento":"ia.analise"`. O campo `codigo` diz a causa (`saldo_esgotado`, `limite_openai`, `timeout`, `indisponivel`, `autenticacao`).
- `saldo_esgotado`: o orçamento do projeto na OpenAI acabou. Aumente o limite em platform.openai.com > projeto > Limits, ou deixe a IA desligada.
- `autenticacao`: chave revogada ou errada. Gere outra chave no projeto do ambiente e troque `OPENAI_API_KEY` na Railway.
- Suspeita de vazamento da chave: revogue em OpenAI > API keys **antes** de qualquer outra ação.
- Avaliação real: GitHub > Actions > "Deploy homologacao" > Run workflow (branch `develop`) com `avaliar_ia` marcado. Não faz deploy. Custa cerca de US$ 0,20. Ver [OPENAI.md](OPENAI.md).

## Registro de incidentes

| Data | Ambiente | O que aconteceu | Ação |
| --- | --- | --- | --- |
| 15/12/2026 | Produção (v0.5.0) | O bloqueio de migrations sensíveis só avisou e não parou o deploy disparado pelo push: o `\| tee` devolvia o código 0 por falta de `pipefail`. O `grant` da função de prontidão para `anon` foi aplicado sem a confirmação digitada. A publicação tinha sido autorizada pelo proprietário, e as três migrations eram aditivas e já estavam revisadas no Release Gate. | `set -euo pipefail` e `shell: bash` no passo de bloqueio; demonstrado que o código passa de 0 para 1 sem a confirmação. Produção conferida: v0.5.0 pronta. |
