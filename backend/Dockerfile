# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
# Prisma's query engine needs OpenSSL.
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund --fetch-retries=5
COPY . .
RUN npx prisma generate && npm run build && npm prune --omit=dev

FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
# The horses' faces beside their notifications (src/push/horse-faces.controller.ts).
COPY --from=build /app/assets ./assets
COPY package.json ./
# The photos and videos members send support: a volume is mounted here,
# which takes this folder's owner when it is first created, so the API can
# write to it.
RUN mkdir /support-files && chown node:node /support-files
# Not root: the image only reads its files, but for those.
USER node
EXPOSE 3000
# Serves the API. Migrations are a separate step that runs first: the
# compose `migrate` service runs this image with `npx prisma migrate deploy`,
# so several copies of the API can start without racing each other.
CMD ["node", "dist/main.js"]
