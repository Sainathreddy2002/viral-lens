FROM node:22-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
RUN npm ci -w apps/api
COPY apps/api ./apps/api
RUN npm run build -w apps/api

FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV DATABASE_PATH=/data/virallens.db
ENV UPLOAD_DIR=/data/uploads

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
RUN npm ci -w apps/api --omit=dev

COPY --from=build /app/apps/api/dist ./apps/api/dist

RUN mkdir -p /data/uploads

EXPOSE 4000
CMD ["node", "apps/api/dist/index.js"]
