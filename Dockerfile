FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && mkdir -p /app/dados && chown node:node /app/dados
USER node
ENV HOST=0.0.0.0 HTTP_ENGINE=express WEB_BUILD=vite NODE_ENV=production
EXPOSE 4173
CMD ["node","server/start.js"]
