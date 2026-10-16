FROM oven/bun:1 AS base
WORKDIR /usr/src/app

FROM base AS install
RUN mkdir -p /temp/dev
COPY package.json bun.lock /temp/dev/
COPY apps/api/package.json /temp/dev/apps/api/
COPY apps/web/package.json /temp/dev/apps/web/
RUN cd /temp/dev && bun install --frozen-lockfile

RUN mkdir -p /temp/prod
COPY package.json bun.lock /temp/prod/
COPY apps/api/package.json /temp/prod/apps/api/
COPY apps/web/package.json /temp/prod/apps/web/
RUN cd /temp/prod && bun install --frozen-lockfile --production

FROM base AS prerelease
COPY apps/api apps/api
COPY apps/web apps/web
COPY tsconfig.json tsconfig.json
COPY --from=install /temp/dev/node_modules node_modules
COPY --from=install /temp/dev/apps/api/node_modules apps/api/node_modules
COPY --from=install /temp/dev/apps/web/node_modules apps/web/node_modules

FROM base AS release
COPY --from=install /temp/prod/node_modules node_modules
COPY --from=install /temp/prod/apps/api/node_modules apps/api/node_modules
COPY apps/api apps/api

USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD bun run -e "const res = await fetch('http://localhost:3000/'); process.exit(res.ok ? 0 : 1)"

ENTRYPOINT ["bun", "src/server.ts"]
WORKDIR /usr/src/app/apps/api
