# Imagem de producao da aplicacao Next.js (saida standalone).
# Mesma imagem para homologacao e producao; o que muda sao as variaveis de ambiente.
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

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
