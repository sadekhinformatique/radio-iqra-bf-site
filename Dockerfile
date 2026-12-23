# Étape de build : Astro génère le site statique + le serveur SSR (admin).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Étape d'exécution : serveur Node autonome d'Astro.
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/src/server/audio-index.json ./audio-index.json
COPY --from=build /app/src/server/quran.json ./quran.json
EXPOSE 8080
CMD ["node", "./dist/server/entry.mjs"]
