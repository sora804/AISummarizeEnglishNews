# nextjs用。なぜ2段(build / run): ビルド道具をイメージに残さず、小さくするため。
FROM node:22-alpine AS build
WORKDIR /app

# なぜ依存を先に入れる: ソースだけ変えたとき、依存の層を再利用するため。
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

# 実行に必要なものだけをコピーして、本番用の依存だけ入れる。
COPY --from=build /app/package.json /app/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts ./next.config.ts

# なぜ非root: node イメージ標準のユーザーで動かし、被害を小さくするため。
USER node

EXPOSE 3000
CMD ["npm", "run", "start"]
