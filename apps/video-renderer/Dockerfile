FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install --no-install-recommends -y ffmpeg fonts-dejavu-core \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY src/container-server.mjs src/render-layout.mjs ./

ENV PORT=8080
EXPOSE 8080
CMD ["node", "container-server.mjs"]
