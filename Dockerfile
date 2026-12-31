# Bunny Basket API. Data lives in /data, mount a volume there (Dokploy: Volumes / Mounts).
# No build step and no native addons: Node 24 runs the TypeScript directly and node:sqlite is built in.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data PORT=8787 NODE_NO_WARNINGS=1
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY server/src ./src
COPY shared /shared
# A fresh named volume copies this directory, so it starts out owned by (and private to) the node user.
RUN mkdir -p /data && chown node:node /data && chmod 700 /data
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://localhost:8787/api/health || exit 1
USER node
# Accounts live in Logto (LOGTO_ENDPOINT, API_RESOURCE, MCP_RESOURCE), see docker-compose.yml. Recipe pictures from MCP are stored in the database in /data.
# Optional: the support chat settings (CHATWOOT_*) as a mounted file. The official server uses the shared Chatwoot
# at https://support.hosting.home.mxgi.io.
CMD ["node", "--env-file-if-exists=/config/support.env", "src/index.ts"]
