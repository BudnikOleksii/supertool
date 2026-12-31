FROM node:26.15.1-alpine AS base
RUN apk add --no-cache libc6-compat
RUN npm install --global pnpm@12.30.1
ENV DO_NOT_TRACK=1
ENV TURBO_TELEMETRY_DISABLED=1
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS pruner
ARG TOOL=money-tracker
WORKDIR /app
COPY . .
RUN pnpm dlx turbo@2.11.17 prune @supertool/${TOOL} --docker

FROM base AS builder
ARG TOOL=money-tracker
WORKDIR /app
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
ARG API_URL=http://api:3001
ENV API_URL=${API_URL}
RUN pnpm exec turbo run build --filter=@supertool/${TOOL}

FROM base AS runner
ARG TOOL=money-tracker
ENV TOOL=${TOOL}
WORKDIR /app
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1
ENV DO_NOT_TRACK=1
ENV TURBO_TELEMETRY_DISABLED=1
COPY --from=builder --chown=nextjs:nodejs /app/apps/${TOOL}/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/${TOOL}/.next/static ./apps/${TOOL}/.next/static
USER nextjs
EXPOSE 3000
CMD ["sh", "-c", "exec node apps/${TOOL}/server.js"]
