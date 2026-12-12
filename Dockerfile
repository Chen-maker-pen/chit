# ---- 1. Build the Vue frontend ----
FROM node:22-bookworm-slim AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# ---- 2. Install API production dependencies (better-sqlite3 is native) ----
FROM node:22-bookworm-slim AS server-deps
WORKDIR /app/server
COPY server/package*.json ./
# better-sqlite3 ships prebuilt binaries, so no compiler toolchain is needed.
RUN npm ci --omit=dev --ignore-scripts

# ---- 3. Runtime: one small image serving API + static frontend ----
FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    PORT=3000 \
    SQLITE_FILE=/data/chit.sqlite \
    STATIC_DIR=/app/client/dist
WORKDIR /app/server
COPY --from=server-deps /app/server/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
COPY --from=client /app/client/dist /app/client/dist
RUN mkdir -p /data && chown -R node:node /data
# Starts as root only to fix ownership of a mounted disk at /data, then the
# app drops to the unprivileged "node" user (uid 1000) before serving traffic.
ENV RUN_AS_UID=1000 RUN_AS_GID=1000
# Persistent storage for SQLite lives in /data: mount a Railway disk or a Docker
# named mount there (see docker-compose.yml).
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/index.js"]
