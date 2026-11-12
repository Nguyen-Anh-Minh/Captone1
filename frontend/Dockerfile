FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# public/ (ảnh Figma) có thể chưa có trên máy mới clone; tạo rỗng để bước COPY bên dưới không lỗi
RUN mkdir -p public
ARG NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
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
