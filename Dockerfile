# Игровой сервер DotaSense — запускается на любом хостинге с Docker (Fly.io, Koyeb, свой VPS).
FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server.js accounts.js libs.js server-libs.js ./
COPY public ./public
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["node", "server.js"]
