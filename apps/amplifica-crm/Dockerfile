# Build do CRM com acesso ao pacote compartilhado do monorepositorio.
FROM node:22-slim AS builder
WORKDIR /app/apps/amplifica-crm
COPY packages/shared /app/packages/shared
COPY apps/amplifica-crm/package*.json ./
RUN npm ci
COPY apps/amplifica-crm/src ./src
COPY apps/amplifica-crm/public ./public
COPY apps/amplifica-crm/index.html apps/amplifica-crm/vite.config.ts apps/amplifica-crm/tsconfig.json ./
RUN npm run build

FROM node:22-slim
WORKDIR /app/apps/amplifica-crm
COPY --from=builder /app/packages/shared /app/packages/shared
COPY --from=builder /app/apps/amplifica-crm/node_modules ./node_modules
COPY --from=builder /app/apps/amplifica-crm/dist ./dist
COPY apps/amplifica-crm/server.ts apps/amplifica-crm/package*.json ./
COPY apps/amplifica-crm/src ./src
COPY apps/amplifica-crm/public ./public
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["./node_modules/.bin/tsx", "server.ts"]
