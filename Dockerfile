# Imagem de producao da aplicacao Next.js (saida standalone).
# A Railway gera uma imagem por ambiente (homologacao e producao).
#
# AUD-01: variaveis NEXT_PUBLIC_* sao embutidas no codigo do navegador durante o
# build. Por isso sao declaradas como ARG: a Railway passa as variaveis do
# ambiente que esta sendo publicado como argumentos de build. Somente as duas
# variaveis publicas sao declaradas; segredos nunca entram como ARG, e o build
# falha se algo parecido com uma chave secreta aparecer no codigo do navegador.
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && sh scripts/verificar-bundle.sh

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
USER app
EXPOSE 3000
# A Railway injeta a variavel PORT com um valor proprio, mas o dominio publico
# foi configurado para a porta 3000. Fixamos a porta para os dois baterem.
CMD ["sh", "-c", "PORT=3000 exec node server.js"]
