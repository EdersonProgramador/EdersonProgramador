# Build do CRM com acesso ao pacote compartilhado do monorepositorio.
# O contexto de build é a raiz do repo (ver .github/workflows/crm-docker.yml).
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
# postgresql-client fornece o pg_dump usado pelo backupService.
# Atenção: pg_dump mais antigo que o servidor Postgres falha com erro de
# versão; se o banco de produção subir de major, revisar este pacote.
RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql-client \
  && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/packages/shared /app/packages/shared
COPY --from=builder /app/apps/amplifica-crm/node_modules ./node_modules
COPY --from=builder /app/apps/amplifica-crm/dist ./dist
COPY apps/amplifica-crm/server.ts apps/amplifica-crm/package*.json ./
COPY apps/amplifica-crm/src ./src
COPY apps/amplifica-crm/public ./public
# Diretórios/arquivos que o processo grava em runtime. Sem volume persistente
# montado neles, o conteúdo se perde a cada redeploy (disco efêmero).
# Se um volume já existente, criado como root, for montado aqui, o usuário
# node pode não conseguir escrever: ajustar a posse do volume uma vez.
RUN mkdir -p backups uploads_secure whatsapp_auth_sessions whatsapp_auth_info logs \
  && printf '[]' > chat_messages_v2.json \
  && chown -R node:node backups uploads_secure whatsapp_auth_sessions whatsapp_auth_info logs chat_messages_v2.json
ENV NODE_ENV=production
ENV PORT=3000
ENV HOME=/home/node
EXPOSE 3000
USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["./node_modules/.bin/tsx", "server.ts"]
