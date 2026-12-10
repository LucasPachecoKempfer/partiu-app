# Imagem do Partiu para o ambiente local e o CI. Produção roda na Vercel, sem esta imagem.
# Alvos: "dev" (npm run dev com recarga) e "producao" (build standalone, usuário sem privilégio).

FROM node:25-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencias
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencias AS dev
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

FROM dependencias AS build
COPY . .
RUN npm run build

FROM base AS producao
ENV NODE_ENV=production
RUN addgroup -S partiu && adduser -S partiu -G partiu
COPY --from=build --chown=partiu:partiu /app/.next/standalone ./
COPY --from=build --chown=partiu:partiu /app/.next/static ./.next/static
COPY --from=build --chown=partiu:partiu /app/public ./public
USER partiu
EXPOSE 3000
ENV PORT=3000 HOSTNAME=0.0.0.0
CMD ["node", "server.js"]
