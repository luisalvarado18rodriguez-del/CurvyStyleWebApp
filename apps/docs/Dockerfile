# Sitio de documentación (Docusaurus) servido con Nginx.
# Contexto de build: la raíz del repo (ver Dockerfile.dockerignore).
#   docker build -f apps/docs/Dockerfile -t curvystyle-docs --build-arg DOCS_URL=https://docs.example.com .

FROM oven/bun:1 AS build
WORKDIR /usr/src/app

# Manifiestos primero para cachear la instalación (el lockfile pide todos los workspaces).
COPY package.json bun.lock bunfig.toml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/docs/package.json apps/docs/
RUN bun install --frozen-lockfile

COPY docs docs
COPY apps/docs apps/docs

# Docusaurus incrusta estas URLs en el HTML generado, por eso son argumentos de build.
ARG DOCS_URL=http://localhost:3002
ARG DOCS_BASE_URL=/
ENV DOCS_URL=$DOCS_URL DOCS_BASE_URL=$DOCS_BASE_URL

WORKDIR /usr/src/app/apps/docs
RUN bun run build

FROM nginx:alpine AS release
COPY apps/docs/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /usr/src/app/apps/docs/build /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
