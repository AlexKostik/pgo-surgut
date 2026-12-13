FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY client/package*.json client/
RUN npm --prefix client ci --no-audit --no-fund
COPY shared/ shared/
COPY client/ client/
RUN npm --prefix client run build

FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY db/package*.json db/
RUN npm ci --omit=dev && npm --prefix db ci --omit=dev
COPY db/ db/
COPY server/ server/
COPY shared/ shared/
COPY --from=build /app/client/dist client/dist
USER node
ENV HOST=0.0.0.0
EXPOSE 3100
CMD ["node", "server/index.js"]
