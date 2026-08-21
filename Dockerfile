# ==============================================================================
# Multi-Tenant WhatsApp Inbound Verification Microservice
# Multi-Stage Production Dockerfile (Target memory < 300MB)
# ==============================================================================

# --- Stage 1: Build ---
FROM node:22-alpine AS builder

WORKDIR /app

# Install build dependencies for better-sqlite3 native compilation
RUN apk add --no-cache python3 make g++ gcc

# Copy dependency specifications
COPY package*.json tsconfig*.json vite.config.ts tailwind.config.js postcss.config.js ./

# Install all dependencies (including devDependencies for build)
RUN npm ci

# Copy source code and assets
COPY src ./src
COPY public ./public
COPY tests ./tests

# Build Frontend (Vite -> dist/public) and Server (tsc -> dist/server)
RUN npm run build

# Remove development dependencies to keep production footprint minimal
RUN npm prune --production

# --- Stage 2: Production Runtime ---
FROM node:22-alpine AS runner

WORKDIR /app

# Install runtime dependencies for better-sqlite3 and curl for container healthcheck
RUN apk add --no-cache curl

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

# Create data directory for volume mount
RUN mkdir -p /app/data && chown -R node:node /app

# Copy production node_modules from builder
COPY --from=builder --chown=node:node /app/node_modules ./node_modules

# Copy built server & client assets
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/src/server/db/schema.sql ./dist/server/db/schema.sql
COPY --from=builder --chown=node:node /app/package.json ./package.json

# Use non-root node user for container security
USER node

# Expose HTTP API & Admin UI port
EXPOSE 3000

# Mount persistent data directory (SQLite DB + Baileys WhatsApp Auth State)
VOLUME ["/app/data"]

# Docker Healthcheck
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:3000/api/v1/health || exit 1

# Start microservice
CMD ["node", "dist/server/index.js"]
