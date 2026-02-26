# syntax=docker.io/docker/dockerfile:1

FROM node:20 AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json package-lock.json* yarn.lock* pnpm-lock.yaml* .npmrc* ./
RUN \
  if [ -f package-lock.json ]; then npm ci --ignore-scripts; \
  elif [ -f yarn.lock ]; then yarn --frozen-lockfile --ignore-scripts; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm i --frozen-lockfile --ignore-scripts; \
  else echo "Lockfile not found." && exit 1; \
  fi

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build-time args (defaults are safe placeholders)
ARG DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/pulse?schema=public"
ARG NEXTAUTH_URL="http://localhost:3000"
ARG NEXT_PUBLIC_API_URL="https://your-api-url.com"
ARG WELL_KNOWN_URL="https://your-org.okta.com/.well-known/openid-configuration"
ARG NEXT_PUBLIC_AUTH_URL="https://your-org.okta.com/"
ARG NEXT_PUBLIC_SESSION_URL="http://localhost:3000/api/auth/session"
ARG NEXT_PUBLIC_REDIRECT_URL="http://localhost:3000"
ARG NEXT_PUBLIC_CLIENT_ID="CHANGE_THIS_AT_BUILD"
ARG NEXT_PUBLIC_JWT_SECRET="CHANGE_THIS_AT_BUILD"
ARG NEXTAUTH_SECRET="CHANGE_THIS_AT_BUILD"
ARG CLIENT_SECRET="CHANGE_THIS_AT_BUILD"
ARG OPENAI_API_KEY="CHANGE_THIS_AT_BUILD"
ARG OPENAI_MODEL="CHANGE_THIS_AT_BUILD"
ARG GITHUB_APP_ID="CHANGE_THIS_AT_BUILD"
ARG GITHUB_APP_INSTALLATION_ID="CHANGE_THIS_AT_BUILD"
ARG GITHUB_APP_PRIVATE_KEY="CHANGE_THIS_AT_BUILD"
ARG SUBSTRATE_API_KEY="CHANGE_THIS_AT_BUILD"
ARG SUBSTRATE_URL="CHANGE_THIS_AT_BUILD"

RUN npx prisma migrate deploy
RUN npm run prisma:generate
RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NODE_TLS_REJECT_UNAUTHORIZED=0

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# server.js is created by next build from the standalone output
# https://nextjs.org/docs/pages/api-reference/config/next-config-js/output
CMD ["node", "server.js"]
