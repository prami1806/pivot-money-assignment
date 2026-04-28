# --- build stage ---
FROM node:20-alpine AS build

WORKDIR /app

RUN npm config set registry https://registry.npmjs.org/

COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund --legacy-peer-deps

COPY index.html vite.config.js ./
COPY src ./src

# Vite needs the API base baked in for the production bundle. We rely on nginx
# to proxy /api -> backend, so the relative default '/api' is correct.
RUN npm run build

# --- runtime stage ---
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
