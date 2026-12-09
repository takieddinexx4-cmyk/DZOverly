# DZOverlay bridge — permanent hosted service.
# HTTPS is terminated by the platform/reverse proxy in front of this
# container; the process speaks HTTP/WebSocket on $PORT (default 4000).
FROM node:22-alpine

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4000

WORKDIR /app

# Dependencies first (cached layer). package-lock.json is committed, so
# npm ci installs exactly the verified versions.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY index.js app.js ./
COPY lib ./lib

USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "index.js"]
