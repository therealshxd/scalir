# Built from the REPOSITORY ROOT (docker build -f site/Dockerfile .), because the site serves the image
# tool's embed bundle, which is built here from apps/image-optimiser first. What the build leaves out
# is in Dockerfile.dockerignore next to this file.
FROM node:22-slim AS embed
WORKDIR /tool
RUN corepack enable
COPY apps/image-optimiser/package.json apps/image-optimiser/package-lock.json ./
RUN npm ci
COPY apps/image-optimiser/ ./
RUN npm run build:embed && test -f dist-embed/embed.js

FROM node:22-slim AS base
# pnpm comes from Corepack, pinned by `packageManager` in package.json
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY site/package.json site/pnpm-lock.yaml site/.npmrc ./
RUN pnpm install --frozen-lockfile

FROM base AS prod-deps
WORKDIR /app
COPY site/package.json site/pnpm-lock.yaml site/.npmrc ./
RUN pnpm install --frozen-lockfile --prod

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY site/ ./
# scripts/apps-build.mjs (prebuild) copies it into public/apps/image-optimiser
COPY --from=embed /tool/dist-embed /embed
# The site reads the tool's version (structured data) from its package.json, at build time only
COPY --from=embed /tool/package.json /apps/image-optimiser/package.json
ENV EMBED_DIST=/embed
ENV NEXT_TELEMETRY_DISABLED=1
# No database is needed here: every page renders on request, because the
# Dokploy build can't reach the separate Postgres service. PAYLOAD_SECRET only
# has to be non-empty for the config to load; the real one is set at runtime.
# SKIP_TYPECHECK: the type-check step can run a small VPS out of memory; types
# are checked by a local `pnpm build` before pushing (see next.config.ts).
# public/ may hold no tracked files (git skips empty folders), but the
# runner copies it, so make sure it exists.
# STANDALONE=true (GitHub's build, .github/workflows/deploy.yml): Next also writes the server and only
# the packages it uses to .next/standalone, for the `package` stage below
ARG STANDALONE=false
ENV STANDALONE=$STANDALONE
RUN mkdir -p public src/endpoints/seed/assets && PAYLOAD_SECRET=build-time-placeholder SKIP_TYPECHECK=true pnpm build

# Only what the server needs to run the site, which GitHub builds and sends to Dokploy, where
# deploy/server.Dockerfile starts it. The seed's photos are read from disk, so they go along. Paths
# stay under /app, as in the build
FROM scratch AS package
COPY --from=builder /app/.next/standalone/ /app/
COPY --from=builder /app/.next/static /app/.next/static
COPY --from=builder /app/public /app/public
COPY --from=builder /app/src/endpoints/seed/assets /app/src/endpoints/seed/assets

# The whole site with every package, started with `next start`: for a build on the server, which the
# sites no longer do (core/docs/LESSONS.md -> GitHub builds). Kept for a site that can't use GitHub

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
