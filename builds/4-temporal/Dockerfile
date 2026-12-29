# The worker, for ECS. Build it from the repo root.
FROM node:24-slim

# Temporal needs the system's TLS certificates, and slim images have none.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN npm install --global pnpm@10.28.0

WORKDIR /app
COPY . .
RUN pnpm install --prod --frozen-lockfile --ignore-scripts --filter "temporal-orders..."

USER node
CMD ["node", "builds/4-temporal/src/worker.ts"]
