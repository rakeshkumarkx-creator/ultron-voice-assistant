FROM node:22-slim

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

ENV NODE_ENV=production
ENV PORT=3847
ENV ULTRON_DATA_DIR=/data

RUN mkdir -p /data

EXPOSE 3847

CMD ["node", "server/index.js"]
