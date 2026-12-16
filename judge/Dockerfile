# The judge service image. It needs the Docker CLI and access to a Docker daemon (see README: the socket is a
# powerful privilege, so run the judge on a dedicated host or behind a restricted socket proxy in production).
FROM node:22-alpine
RUN apk add --no-cache docker-cli
WORKDIR /app
COPY package.json ./
COPY src ./src
USER node
ENV JUDGE_HOST=0.0.0.0 JUDGE_PORT=4000
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:4000/health || exit 1
CMD ["node", "src/server.mjs"]
