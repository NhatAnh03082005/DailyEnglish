FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund && npm cache clean --force
COPY . .

FROM dependencies AS build
ARG APP_ENV=staging
ARG SITE_URL
ENV APP_ENV=$APP_ENV SITE_URL=$SITE_URL DAILYENGLISH_AUTH_MODE=backend NEXT_PUBLIC_USE_API_MOCKS=false NEXT_TELEMETRY_DISABLED=1 DAILYENGLISH_BUILD_STANDALONE=1
RUN npm run build

FROM node:24-bookworm-slim AS production
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
CMD ["node", "server.js"]

FROM dependencies AS development
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]
