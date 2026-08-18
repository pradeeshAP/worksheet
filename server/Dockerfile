# syntax=docker/dockerfile:1

# --- deps: install once, reused by both the build and (pruned) runtime stages ---
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# --- build: compile TypeScript and generate the Prisma client for the target platform ---
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# --- prod-deps: a second install, production-only, so it can be copied without any devDependencies ---
FROM node:22-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev
RUN npx prisma generate

# --- runtime: the actual image that ships ---
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

RUN addgroup -S ascending && adduser -S ascending -G ascending

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY prisma ./prisma
COPY package.json ./

USER ascending
EXPOSE 4000

# Talks to the real /health endpoint (checks DB connectivity, not just process liveness).
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Migrations are applied as a separate deploy step (`npx prisma migrate deploy`),
# not baked into the container start — see the CI workflow / README for why.
CMD ["node", "dist/src/main.js"]
