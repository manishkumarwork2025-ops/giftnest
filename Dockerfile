# GiftNest - minimal image. Works on Railway, Fly.io, a VPS, anywhere Docker runs.

FROM node:20-alpine

WORKDIR /app

COPY package.json server.js index.html create.html gift.html 404.html style.css home.js create.js gift.js ./

ENV PORT=3000
ENV DATA_DIR=/data

VOLUME ["/data"]
EXPOSE 3000

CMD ["node", "server.js"]
