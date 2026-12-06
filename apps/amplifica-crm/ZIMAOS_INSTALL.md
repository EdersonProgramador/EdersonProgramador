# Amplifica CRM - Guia de Instalação ZimaOS / CasaOS

Este CRM roda em container Docker e é publicado no GitHub Container Registry (GHCR) do projeto.

## Imagem publicada

- `ghcr.io/edersonprogramador/amplifica-crm:2.9.54` (versão atual)
- `ghcr.io/edersonprogramador/amplifica-crm:2.9` (última 2.9.x)
- `ghcr.io/edersonprogramador/amplifica-crm:latest`

O pacote é público: o host consegue baixar sem login. A imagem é gerada automaticamente pelo workflow `.github/workflows/crm-docker.yml` a cada push em `main` que altere o CRM ou `packages/shared`.

## Estrutura

- `Dockerfile`: build do CRM usando o contexto da raiz do monorrepo.
- `docker-compose.yml`: orquestração para ZimaOS/CasaOS, já apontando para a imagem do GHCR.
- `db/init.sql`: referência do schema para um PostgreSQL local (a aplicação usa Supabase por padrão).

## Como instalar no ZimaOS (CasaOS)

1. **Baixe a imagem** (opcional; o Compose também baixa):
   ```bash
   docker pull ghcr.io/edersonprogramador/amplifica-crm:2.9.54
   ```
2. **Prepare o `.env`** na pasta `apps/amplifica-crm`:
   - `JWT_SECRET`: obrigatório.
   - `VITE_COMPANY_NAME`: nome da agência (White Label).
   - `VITE_PRIMARY_COLOR`: cor principal (opcional).
   - `SUPABASE_URL`: URL do projeto Supabase (deve terminar em `.co`, não `.com`).
   - `SUPABASE_ANON_KEY`: chave anônima do Supabase.
   - `SUPABASE_SERVICE_ROLE_KEY`: chave de serviço (evita erros de Row-Level Security).
   - `GEMINI_API_KEY`: chave da API Gemini (opcional).
   - Alternativa sem Supabase: `DATABASE_URL`, `ADMIN_EMAIL` e `ADMIN_PASSWORD`.
   - `APP_URL`: URL pública do CRM (ex.: `https://crm.seudominio.com.br`).
3. **Importe o Compose**: no CasaOS, vá em **App Store → Custom Install → Import** e selecione `apps/amplifica-crm/docker-compose.yml`.
4. **Instale**. O CRM ficará em `http://<IP-DO-ZIMAOS>:3009` (ou na porta publicada pelo proxy).

## Atualizar para uma nova versão

```bash
cd apps/amplifica-crm
docker compose pull
docker compose up -d
```

Para fixar outra versão sem editar o arquivo:

```bash
CRM_IMAGE=ghcr.io/edersonprogramador/amplifica-crm:2.9 docker compose up -d
```

## Acesso

- Aplicação: `https://seu-dominio.com` (recomendado) ou `https://<IP-DO-ZIMAOS>:3009`.
- Configure o proxy reverso do ZimaOS/CasaOS para encaminhar o domínio à porta `3009`.
- Para o embed em `/agencia/admin`, o proxy deve encaminhar esse caminho para o CRM e manter o mesmo domínio do site.
