FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# public/ (ảnh Figma) có thể chưa có trên máy mới clone; tạo rỗng để bước COPY bên dưới không lỗi
RUN mkdir -p public
# Same-origin API: the browser calls /api/v1 on the web, Next forwards to Core (next.config.mjs rewrites).
ARG NEXT_PUBLIC_API_URL=/api/v1
ARG CORE_INTERNAL_URL=http://core:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV CORE_INTERNAL_URL=$CORE_INTERNAL_URL
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# Next standalone không tự chép public/: thiếu dòng này thì mọi ảnh trong public/ trả 404
COPY --from=build /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
