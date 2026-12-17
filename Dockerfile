# syntax=docker/dockerfile:1
FROM node:26-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./

# ---- test: runs the test suite against the compose "mongo" service (docker compose run --rm test) ----
FROM base AS test
ENV NODE_ENV=test
RUN npm ci --no-audit --no-fund
COPY . .
CMD ["npm", "test"]

# ---- app: production image (the default target); also runs the nightly-reset scheduler ----
FROM base AS app
ENV NODE_ENV=production \
    PORT=3000
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY app ./app
COPY config ./config
COPY public ./public
COPY scripts ./scripts
COPY server.js ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
    CMD wget -q -O /dev/null http://127.0.0.1:3000/healthz || exit 1
CMD ["node", "server.js"]
