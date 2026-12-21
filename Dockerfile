# The same image as apps/image-optimiser/Dockerfile, built from the repository root, so self-hosting
# instructions and existing deployments that point at the root keep working. Change both together.
FROM node:22-alpine AS build
WORKDIR /app
# Use the npm version pinned in package.json (packageManager) via Corepack.
RUN corepack enable && corepack prepare npm@11.17.0 --activate
COPY apps/image-optimiser/package*.json ./
RUN npm ci
COPY apps/image-optimiser/ ./
RUN npm run build:app

FROM nginx:alpine AS final
COPY apps/image-optimiser/nginx.app.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist-app /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
