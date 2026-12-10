# =========================================================================
# Stage 1: Frontend Build (React 19 + TypeScript + Vite)
# =========================================================================
FROM node:22-slim AS builder

WORKDIR /app

# Install build dependencies
COPY package.json ./
RUN npm install --no-audit --no-fund

# Inject Hugging Face Space Variables at Vite build time (never bake secrets here)
ARG VITE_APP_NAME="Intelligent Diabetes Assistant"
ARG VITE_API_URL=""
ARG VITE_FIREBASE_API_KEY=""
ARG VITE_FIREBASE_AUTH_DOMAIN=""
ARG VITE_FIREBASE_PROJECT_ID=""
ARG VITE_FIREBASE_STORAGE_BUCKET=""
ARG VITE_FIREBASE_MESSAGING_SENDER_ID=""
ARG VITE_FIREBASE_APP_ID=""
ARG VITE_FIREBASE_MEASUREMENT_ID=""
ARG VITE_FIREBASE_DATABASE_ID="(default)"

ENV VITE_APP_NAME=$VITE_APP_NAME \
    VITE_API_URL=$VITE_API_URL \
    VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY \
    VITE_FIREBASE_AUTH_DOMAIN=$VITE_FIREBASE_AUTH_DOMAIN \
    VITE_FIREBASE_PROJECT_ID=$VITE_FIREBASE_PROJECT_ID \
    VITE_FIREBASE_STORAGE_BUCKET=$VITE_FIREBASE_STORAGE_BUCKET \
    VITE_FIREBASE_MESSAGING_SENDER_ID=$VITE_FIREBASE_MESSAGING_SENDER_ID \
    VITE_FIREBASE_APP_ID=$VITE_FIREBASE_APP_ID \
    VITE_FIREBASE_MEASUREMENT_ID=$VITE_FIREBASE_MEASUREMENT_ID \
    VITE_FIREBASE_DATABASE_ID=$VITE_FIREBASE_DATABASE_ID

# Copy frontend source and build static bundle into /app/dist
COPY index.html vite.config.ts tsconfig.json metadata.json ./
COPY src ./src
COPY public ./public

RUN npm run build

# =========================================================================
# Stage 2: Production Runtime (Express API + ML Trainer + Static SPA on 7860)
# =========================================================================
FROM node:22-slim AS runner

# Create non-root UID 1000 user required by Hugging Face Spaces
RUN userdel -r node 2>/dev/null || true \
    && useradd -m -u 1000 user

ENV HOME=/home/user \
    NODE_ENV=production \
    PORT=7860 \
    HOST=0.0.0.0 \
    TMPDIR=/app/tmp

WORKDIR /app

# Install production runtime dependencies only (includes tsx, express, nodemailer, dotenv)
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Copy built frontend static assets and full-stack server + ML datasets/model
COPY --from=builder /app/dist ./dist
COPY server.ts ./
COPY server ./server
COPY data ./data
COPY public ./public

# Ensure all runtime, ML model, upload, temp, and cache directories are owned by UID 1000
RUN mkdir -p /app/data /app/uploads /app/tmp /home/user/.cache /home/user/.npm \
    && chown -R 1000:1000 /app /home/user

USER 1000

EXPOSE 7860

CMD ["./node_modules/.bin/tsx", "server.ts"]
