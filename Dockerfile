# syntax=docker/dockerfile:1
# Botanica on Fly.io: SvelteKit (adapter-node) under Litestream. See MIGRATION.md and docs/restore.md.

# ---- Build the app ----
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# ---- Litestream, checked against the release's checksums.txt ----
FROM debian:trixie-slim AS litestream
ARG LITESTREAM_VERSION=0.5.20
ARG LITESTREAM_SHA256=4e1688865b0b3e064de9ca3c6b4145389c4835b05c416e584f034b9c3bf424f6
ADD https://github.com/benbjohnson/litestream/releases/download/v${LITESTREAM_VERSION}/litestream-${LITESTREAM_VERSION}-linux-x86_64.tar.gz /tmp/litestream.tar.gz
RUN echo "${LITESTREAM_SHA256}  /tmp/litestream.tar.gz" | sha256sum -c - \
	&& tar -xzf /tmp/litestream.tar.gz -C /usr/local/bin litestream

# ---- Runtime ----
FROM node:24-slim
# ca-certificates: Litestream (Go) uses the system's CA list to reach Tigris.
# sqlite3: for looking at the database over `fly ssh console`.
RUN apt-get update \
	&& apt-get install -y --no-install-recommends ca-certificates sqlite3 \
	&& rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production
COPY --from=litestream /usr/local/bin/litestream /usr/local/bin/litestream
COPY --from=build /app/build ./build
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
# For scripts run over `fly ssh console` (set-password, pics:sync, db:import), as TypeScript.
COPY scripts ./scripts
COPY src/lib ./src/lib
COPY deploy/litestream.yml /etc/litestream.yml
COPY --chmod=755 deploy/start.sh ./start.sh
EXPOSE 3000
CMD ["/app/start.sh"]
