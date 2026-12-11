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
3. Em **Project Settings > API Keys**, copie a **publishable key** e crie uma **secret key**.
4. A URL do projeto é `https://<Project ID>.supabase.co`.
5. Em **Authentication > Sign In / Providers**, desligue **Allow new users to sign up**. Usuários entram só por convite (**Authentication > Users > Invite user**).

Uma vez só, para a conta:

6. Em **Account > Access Tokens**, gere um token chamado `github-actions`. Ele é o `SUPABASE_ACCESS_TOKEN`.

> O plano gratuito permite dois projetos ativos e pausa projetos sem uso por uma semana. Para a demonstração, abra o sistema alguns dias antes.

## 2. Railway (um serviço, dois ambientes)

1. Em [railway.com](https://railway.com), **New Project > Empty Project**. Nome `popo-pricing-intelligence`.
2. **Create > Empty Service**. Nome `web` (é o `RAILWAY_SERVICE`). **Não conecte o repositório do GitHub**: quem publica é o GitHub Actions.
3. Renomeie o ambiente padrão para `production` e crie um ambiente `staging` (**Environments > New Environment**).
4. Em cada ambiente, no serviço `web`, aba **Variables**, cadastre:

   | Variável | Valor |
   | --- | --- |
   | `APP_ENV` | `staging` ou `production` |
   | `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase do mesmo ambiente |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key do mesmo ambiente |
   | `SUPABASE_SECRET_KEY` | secret key do mesmo ambiente |
   | `AI_ENABLED` | `false` por enquanto |

5. Em **Settings > Networking**, clique em **Generate Domain**. O endereço gerado é o `APP_URL` (ex.: `https://web-staging-xxxx.up.railway.app`).
6. Em **Project Settings > Tokens**, crie um **project token** para cada ambiente. Cada um é o `RAILWAY_TOKEN` do ambiente correspondente.

## 3. GitHub

1. Em **Settings > Environments**, crie `staging` e `production`.
2. Em `production`, marque **Required reviewers** e adicione você. Restrinja **Deployment branches** a `main` (e `staging` a `develop`).
3. Em cada environment, cadastre:

   | Tipo | Nome | Origem |
   | --- | --- | --- |
   | Secret | `SUPABASE_ACCESS_TOKEN` | passo 1.6 (o mesmo nos dois) |
   | Secret | `SUPABASE_DB_PASSWORD` | passo 1.1 do ambiente |
   | Secret | `RAILWAY_TOKEN` | passo 2.6 do ambiente |
   | Variable | `SUPABASE_PROJECT_ID` | passo 1.2 do ambiente |
   | Variable | `RAILWAY_SERVICE` | `web` |
   | Variable | `APP_URL` | passo 2.5 do ambiente |

4. Em **Settings > Rules > Rulesets**, proteja `main` e `develop`: exigir pull request e os checks `app`, `database` e `secrets` passando.

## 4. Primeiro deploy

1. Faça um pull request qualquer para `develop` e confira o CI verde.
2. Ao fazer merge, o workflow **Deploy homologação** aplica as migrations e publica. Abra `APP_URL/api/health`: deve responder `"status":"ok"`.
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
