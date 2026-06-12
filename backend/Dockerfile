# ─────────────────────────────────────────────────────────────────
#  Stage 1: Builder
# ─────────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files and install ALL deps (including devDeps for build)
COPY package.json package-lock.json* ./
RUN npm ci

# Copy source and build
COPY tsconfig.json nest-cli.json ./
COPY src/ ./src/
RUN npm run build

# ─────────────────────────────────────────────────────────────────
#  Stage 2: Runner — lean production image
# ─────────────────────────────────────────────────────────────────
FROM node:20-alpine AS runner

WORKDIR /app

# Copy compiled output
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# The backend needs access to Docker socket at runtime (mounted via volume)
# Do NOT bundle the socket into the image

ENV NODE_ENV=production
EXPOSE 3001

CMD ["node", "dist/main.js"]
