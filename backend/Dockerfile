FROM node:20-alpine

WORKDIR /app

# Force public npm registry — overrides any host ~/.npmrc that may point
# to a private artifactory that is unreachable inside the container.
RUN npm config set registry https://registry.npmjs.org/

# Install dependencies first to maximise layer caching
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

# Copy source and bundled JSON datasets
COPY src ./src
COPY data ./data

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

CMD ["node", "src/server.js"]
