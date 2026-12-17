FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# 앱 화면 파일을 담은 Caddy. 설정은 infra/Caddyfile을 연결해서 쓴다.
FROM caddy:2-alpine
COPY --from=build /app/dist /srv
