FROM node:22-slim AS base
# pnpm comes from Corepack, pinned by `packageManager` in package.json
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

FROM base AS prod-deps
WORKDIR /app
COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile --prod

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# No database is needed here: every page renders on request, because the
# Dokploy build can't reach the separate Postgres service. PAYLOAD_SECRET only
# has to be non-empty for the config to load; the real one is set at runtime.
# SKIP_TYPECHECK: the type-check step can run a small VPS out of memory; types
# are checked by a local `pnpm build` before pushing (see next.config.ts).
# public/ may hold no tracked files (git skips empty folders), but the
# runner copies it, so make sure it exists.
RUN mkdir -p public && PAYLOAD_SECRET=build-time-placeholder SKIP_TYPECHECK=true pnpm build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs

# Uploaded media lives in /app/public/media and applicants' CVs in
# /app/private/cvs (never served as static files). Mount a Dokploy volume at
# each so uploads survive redeploys (and include both in the off-server backups).
RUN mkdir -p /app/public/media /app/private/cvs && chown -R nextjs:nodejs /app/public /app/private

# --chown on each COPY instead of a recursive chown afterwards, which can
# stall for a long time on a slow VPS disk.
COPY --from=prod-deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/next.config.ts ./next.config.ts
# next.config.ts imports this at runtime too
COPY --from=builder --chown=nextjs:nodejs /app/redirects.ts ./redirects.ts
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json
COPY --from=builder --chown=nextjs:nodejs /app/src ./src

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# App and database check (the slim image has no curl, so use Node's fetch).
# start-period covers boot, including any pending migrations.
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/next/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node_modules/.bin/next", "start"]
