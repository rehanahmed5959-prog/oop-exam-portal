# Single-container deployment: API + built frontend + local g++ sandbox + SQLite.
# Build:  docker build -t oop-exam-portal .
# Run:    docker run -p 8787:8787 -v oopdata:/data --cap-add SYS_ADMIN oop-exam-portal
# --cap-add SYS_ADMIN lets the runner put each program in its own network namespace (no network access).
# Without it the server still runs but logs a warning that user programs can reach the network.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci
COPY web web
RUN npm run build -w web

FROM node:22-bookworm-slim
# g++ compiles student code; libasan/libubsan come with it for the memory-error checks.
RUN apt-get update && apt-get install -y --no-install-recommends g++ gcc libc6-dev \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --omit=dev -w server
COPY server server
COPY --from=build /app/web/dist web/dist
ENV NODE_ENV=production PORT=8787 DATABASE_PATH=/data/portal.db
VOLUME /data
EXPOSE 8787
# Runs as root on purpose: the runner needs it to switch every job to its own unprivileged uid (61000+)
# and to create network namespaces. User code itself never runs as root.
CMD ["node", "server/src/node.js"]
