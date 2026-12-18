# Starts the finished site that GitHub builds and uploads (.github/workflows/deploy.yml). Nothing is
# installed or built on the server: it runs every client site. Dokploy builds this in seconds.
FROM node:22-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
# The same user as the Dockerfile's runner (uid 1001), so the uploads already in a site's volumes stay
# writable when it moves from server builds to GitHub builds
RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs
# An archive, because a zip loses the links between packages that pnpm relies on
ADD app.tar.gz /app/
# The site only writes to these: Next's cache, uploads (a volume at /app/public/media) and everything
# under private/ (applicants' CVs at private/cvs, a site's own private uploads such as Mr Wardrobes'
# private/consultation-photos; never served as files). An empty volume takes its owner from here
RUN mkdir -p .next/cache public/media private/cvs \
  && chown -R nextjs:nodejs .next/cache public/media private
USER nextjs
EXPOSE 3000
# The slim image has no curl, so Node's fetch; start-period covers boot, with any pending migrations
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/next/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
