# syntax=docker/dockerfile:1

# ---- build ----
FROM node:26-alpine AS builder
WORKDIR /app
RUN apk upgrade --no-cache && npm i -g bun@1
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
# Explicit copies keep the uploaded archive, node_modules and .next out of the build.
COPY tsconfig.json next.config.ts postcss.config.mjs tailwind.config.ts components.json proxy.ts next-env.d.ts ./
COPY src ./src
COPY public ./public
RUN bun run build

# ---- runtime ----
FROM node:26-alpine AS runner
WORKDIR /app
RUN echo "os-refresh 2026-12-03" && apk upgrade --no-cache
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
USER node
EXPOSE 3000
CMD ["npm", "start"]
