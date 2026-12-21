# Serves a full app already built by GitHub (.github/workflows/site.yml): nothing is built on the
# server. The same files and nginx settings as ../Dockerfile, the self-host image.
FROM nginx:alpine
COPY nginx.app.conf /etc/nginx/conf.d/default.conf
COPY dist-app /usr/share/nginx/html
EXPOSE 80
