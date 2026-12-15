FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY frontend/package*.json frontend/
RUN npm --prefix frontend ci --no-audit --no-fund
COPY shared/ shared/
COPY frontend/ frontend/
RUN npm --prefix frontend run build && node frontend/portable.mjs

FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY backend/ backend/
COPY shared/ shared/
COPY --from=build /app/frontend/dist frontend/dist
COPY docs/Presentation.pdf docs/PGO_Kostin_607-52.pdf docs/
USER node
ENV HOST=0.0.0.0
EXPOSE 3100
CMD ["node", "backend/index.js"]
