# Guia de configuração dos ambientes

Passo a passo para ligar homologação (staging) e produção. Faça uma vez. **Nenhuma chave deve ser colada em chat, issue ou arquivo do repositório**: copie do painel de origem e cole direto no cofre indicado.

## Visão geral

| Peça | Homologação | Produção |
| --- | --- | --- |
| Branch do Git | `develop` | `main` |
| Projeto Supabase | `popo-staging` | `popo-producao` |
| Ambiente Railway | `staging` | `production` |
| GitHub Environment | `staging` | `production` (com aprovação) |

## 1. Supabase (dois projetos)

Para cada ambiente:

1. Em [supabase.com/dashboard](https://supabase.com/dashboard), **New project**. Nome `popo-staging` (depois `popo-producao`), região São Paulo (`sa-east-1`). Gere uma senha forte de banco e guarde no seu gerenciador de senhas: ela é o `SUPABASE_DB_PASSWORD`.
2. Em **Project Settings > General**, copie o **Project ID** (o `SUPABASE_PROJECT_ID`).
3. Em **Project Settings > API Keys**, copie a **publishable key**. A aplicação não precisa de secret key.
4. A URL do projeto é `https://<Project ID>.supabase.co`.
5. Em **Authentication > Sign In / Providers**, desligue **Allow new users to sign up**. Usuários entram só por convite (**Authentication > Users > Invite user**).

Uma vez só, para a conta:

6. Em **Account > Access Tokens**, gere um token chamado `github-actions`. Ele é o `SUPABASE_ACCESS_TOKEN`.

> O plano gratuito permite dois projetos ativos e pausa projetos sem uso por uma semana. Para a demonstração, abra o sistema alguns dias antes.

## 2. Railway (um projeto, dois ambientes)

1. Em [railway.com/new](https://railway.com/new), escolha **Empty Service**. A Railway cria o projeto com um serviço. Renomeie o serviço para `web` (clique no título do painel). **Não conecte o repositório do GitHub**: quem publica é o GitHub Actions.
2. No topo, abra a lista de ambientes e crie `staging`. Se o ambiente novo vier vazio, crie nele um **Empty Service**. Cada ambiente precisa de um serviço; anote o nome de cada um (é o `RAILWAY_SERVICE` daquele ambiente).
3. Em cada ambiente, no serviço, aba **Variables > Raw Editor**, cadastre:

   | Variável | Valor |
   | --- | --- |
   | `APP_ENV` | `staging` ou `production` |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Integrations > Data API, sem o `/rest/v1/` final |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key do mesmo ambiente |
   | `AI_ENABLED` | `false` por enquanto |

   "Service is offline" é normal até o primeiro deploy pelo GitHub. Se existir `SUPABASE_SECRET_KEY` de uma versão anterior, apague-a: a aplicação não usa mais essa chave.
4. Em **Settings > Networking**, clique em **Generate Domain** (porta `3000`). O endereço gerado é o `APP_URL` do ambiente.
5. Copie o **Project ID** em engrenagem do projeto > **General**.
6. Em [railway.com/account/tokens](https://railway.com/account/tokens), crie um token de conta chamado `github`. Ele é o `RAILWAY_API_TOKEN` (o mesmo nos dois ambientes).

## 3. GitHub

1. Em **Settings > Environments**, crie `staging` e `production`.
2. Em `production`, marque **Required reviewers** e adicione você. Restrinja **Deployment branches** a `main` (e `staging` a `develop`).
3. Em cada environment, cadastre:

   | Tipo | Nome | Origem |
   | --- | --- | --- |
   | Secret | `SUPABASE_ACCESS_TOKEN` | passo 1.6 (o mesmo nos dois) |
   | Secret | `SUPABASE_DB_PASSWORD` | passo 1.1 do ambiente |
   | Secret | `RAILWAY_API_TOKEN` | passo 2.6 (o mesmo nos dois) |
   | Variable | `RAILWAY_PROJECT_ID` | Railway > projeto > Settings > General |
   | Variable | `SUPABASE_PROJECT_ID` | passo 1.2 do ambiente |
   | Variable | `RAILWAY_SERVICE` | nome do serviço no ambiente (passo 2.2) |
   | Variable | `APP_URL` | passo 2.4 do ambiente |

4. Em **Settings > Rules > Rulesets**, proteja `main` e `develop`: exigir pull request e os checks `app`, `database` e `secrets` passando.

## 4. Primeiro deploy

1. Faça um pull request qualquer para `develop` e confira o CI verde.
2. Ao fazer merge, o workflow **Deploy homologação** aplica as migrations e publica. Abra `APP_URL/api/ready`: deve responder `"status":"pronto"` com o ambiente e o projeto Supabase corretos.
3. Convide seu usuário no Supabase de homologação e, no **SQL Editor**, torne-o administrador:

   ```sql
   insert into public.perfis (usuario_id, nome, papel)
   select id, 'Seu nome', 'admin' from auth.users where email = 'seu@email';
   ```

4. Quando homologação estiver validada, abra pull request de `develop` para `main`. O deploy de produção para e espera sua aprovação.

## 5. Desenvolvimento local

```bash
nvm use            # Node 24
npm ci
npm run db:start   # Supabase local (precisa do Docker)
cp .env.example .env.local   # preencha com os valores mostrados pelo db:start
npm run dev
```

`.env.local` nunca vai para o Git. Use só o Supabase local em desenvolvimento.

### Dados e usuários de demonstração (Fase 05)

```bash
npm run db:demo          # carga fictícia + usuários locais (idempotente; recusa banco que não seja local)
npm run test:integracao  # REV-04 e RLS contra o Supabase local
npm run build && npx next start -p 3100   # com as variáveis do .env.local
npm run test:e2e         # testes de interface (E2E_URL=http://127.0.0.1:3100)
```

Usuários locais (senha `demo-local-123`, só na sua máquina): `admin@popo.local`, `gestor@popo.local`, `vendedor@popo.local` e `inativo@popo.local`. Rode `npm run db:test` antes da carga ou depois de `npm run db:reset`: os testes pgTAP esperam o banco sem a demonstração.

### Usuários de homologação

A carga de demonstração roda sozinha no deploy de homologação, mas os usuários não. Para entrar em homologação:

1. Supabase, projeto **popo-staging** > **Authentication > Users > Add user > Create new user**. Informe e-mail e uma senha forte, e marque **Auto Confirm User**.
2. **SQL Editor**, troque o e-mail e rode: `insert into public.perfis (usuario_id, nome, papel) select id, 'Seu nome', 'admin' from auth.users where email = 'seu-email';`
3. Repita para um usuário `gestor`, se quiser demonstrar os dois perfis.

Nunca crie usuários com as senhas de demonstração local em homologação ou produção.
