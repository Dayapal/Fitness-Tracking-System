FROM node:22.23.5-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
COPY shared/package.json shared/

FROM base AS build
RUN npm ci
COPY tsconfig.base.json ./
COPY client/ client/
COPY server/ server/
COPY shared/ shared/
RUN npm run build

FROM base AS runtime
ENV NODE_ENV=production API_HOST=0.0.0.0 API_PORT=3001
RUN npm ci --omit=dev --workspace @repmetrics/server --workspace @repmetrics/shared \
    && npm cache clean --force
COPY --from=build /app/client/dist/ client/dist/
COPY --from=build /app/server/dist/ server/dist/
COPY --from=build /app/shared/dist/ shared/dist/
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=4s --start-period=40s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.API_PORT + '/api/v1/health/ready', { signal: AbortSignal.timeout(2500) }).then(response => process.exit(response.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server/dist/index.js", "--serve-client"]
