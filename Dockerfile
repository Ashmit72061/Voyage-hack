FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY src src
COPY public public
RUN npm run build

FROM nginx:alpine AS web
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

FROM python:3.13-slim AS api
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server server
CMD ["python","-m","uvicorn","server.main:app","--host","0.0.0.0","--port","8100"]

FROM api AS hosted
COPY --from=build /app/dist /app/dist
ENV SESSION_HTTPS_ONLY=true
CMD ["sh", "-c", "exec python -m uvicorn server.hosted:app --host 0.0.0.0 --port ${PORT:-10000}"]
