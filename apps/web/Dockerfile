# Web (React + Vite) servida con Nginx.
# Contexto de build: la raíz del repo (ver Dockerfile.dockerignore).
#   docker build -f apps/web/Dockerfile -t curvystyle-web --build-arg VITE_API_URL=https://api.example.com .

FROM oven/bun:1 AS build
WORKDIR /usr/src/app

# Manifiestos primero para cachear la instalación (el lockfile pide todos los workspaces).
COPY package.json bun.lock bunfig.toml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/docs/package.json apps/docs/
RUN bun install --frozen-lockfile

COPY apps/web apps/web

# Vite incrusta la URL de la API en el JavaScript generado, por eso es argumento de build.
ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=$VITE_API_URL

WORKDIR /usr/src/app/apps/web
RUN bun run build

FROM nginx:alpine AS release
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /usr/src/app/apps/web/dist /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
