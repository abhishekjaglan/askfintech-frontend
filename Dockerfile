# ====================================
# Multi-Stage Dockerfile for Azure Container Apps
# Vite React TypeScript Application
# Frontend RAG Service — served via `serve` (no nginx)
# Azure Container Apps handles ingress/routing
# ====================================

# Stage 1: Build Stage
FROM node:20-alpine AS builder

# Inject Zscaler cert BEFORE any network call
COPY Zscaler_Root_CA.crt /usr/local/share/ca-certificates/Zscaler_Root_CA.crt
RUN cat /usr/local/share/ca-certificates/Zscaler_Root_CA.crt >> /etc/ssl/certs/ca-certificates.crt
ENV NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt

# Set working directory
WORKDIR /app

# Copy package files first for better layer caching
COPY package*.json ./

# Install all dependencies (including dev dependencies for build)
RUN npm ci

# Copy source code and config files
COPY . .

# Accept backend API URL at build time — Vite bakes VITE_* vars into the static bundle.
# Azure Container Apps cannot inject these at runtime; pass via --build-arg when building.
# Example: docker build --build-arg VITE_API_URL=https://backend.azurecontainerapps.io ...
ARG VITE_API_URL=http://localhost:3001
ENV VITE_API_URL=$VITE_API_URL

# Build the application (tsc -b && vite build → outputs to /app/dist)
RUN npm run build

# ====================================
# Stage 2: Production Stage
# Lightweight Node.js image with `serve` for static SPA hosting
FROM node:20-alpine AS production

# Inject Zscaler cert
COPY Zscaler_Root_CA.crt /usr/local/share/ca-certificates/Zscaler_Root_CA.crt
RUN cat /usr/local/share/ca-certificates/Zscaler_Root_CA.crt >> /etc/ssl/certs/ca-certificates.crt

# Install `serve` globally — lightweight static file server with SPA support
RUN npm install -g serve

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Set working directory
WORKDIR /app

# Copy built assets from builder
COPY --from=builder /app/dist ./dist

# Change ownership
RUN chown -R nodejs:nodejs /app

# Switch to non-root user
USER nodejs

# Azure Container Apps ingress expects port 80
EXPOSE 5173

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
    CMD node -e "fetch('http://localhost:5173').then(r=>{process.exit(r.ok?0:1)}).catch(()=>process.exit(1))"

# serve -s = SPA mode (serves index.html for all routes, like React Router)
# -l 5173 = listen on port 5173
CMD ["serve", "-s", "dist", "-l", "5173"]