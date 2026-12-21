# Dockerfile customizado para Coolify
# Build do client em estagio separado (sem Chromium) para reduzir RAM no npm run build.
# Runtime sem client/node_modules — so serve client/build estatico.

# --- Estagio 1: build do React (so client; menos memoria que build na imagem final) ---
FROM node:22-alpine AS client-builder

WORKDIR /app/client

COPY client/package*.json ./
RUN rm -f package-lock.json && npm install --legacy-peer-deps

COPY client/ ./

ENV CI=false
ENV GENERATE_SOURCEMAP=false
ENV DISABLE_ESLINT_PLUGIN=true
ENV NODE_OPTIONS="--max-old-space-size=2048"
ARG BUILD_ID
ENV REACT_APP_BUILD_ID=${BUILD_ID}
RUN npm run build

# --- Estagio 2: runtime ---
# Node 22 (Pacotes 2, 21/12/2026): o 20 saiu de suporte e o puppeteer 25+ pede Node >= 22.12 (ele virou ESM e o
# require dele depende do require(esm) do Node 22.12). Voltar para o 20 exige voltar o puppeteer para ^24.
FROM node:22-alpine

WORKDIR /app

# Chromium para Puppeteer (PDF de propostas e OS) - Alpine usa apk, nao apt
#
# `tzdata` (Etapa 39, onda de correcao F1): a musl do Alpine NAO embute base de fusos. Sem este
# pacote, o `ENV TZ` abaixo e ignorado em silencio e o processo volta para UTC - o sintoma some do
# log e nao some do produto. As DUAS linhas, nunca uma so.
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    tzdata

# Fuso do negocio no processo inteiro: sem isto o contêiner roda em UTC e todo `new Date()` local
# do servidor pula para o dia seguinte as 21h BRT. NAO afeta `date('now')` do SQLite (sempre UTC) e
# NAO e do que a regua de atraso depende - `hojeLocalISO` recorta o dia por `Intl` com o fuso
# constante, exatamente para nao depender de configuracao de deploy. Isto aqui e o cinto; o
# suspensorio esta no codigo.
ENV TZ=America/Sao_Paulo

# PUPPETEER_SKIP_DOWNLOAD: o nome antigo (PUPPETEER_SKIP_CHROMIUM_DOWNLOAD) o puppeteer 2x ja nao le; quem evitava o
# download do Chrome era o EXECUTABLE_PATH abaixo. Os dois juntos: nada de Chrome baixado, so o Chromium do apk.
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV NODE_ENV=production
ENV PORT=3000

COPY package*.json ./
COPY server/package*.json ./server/

# So runtime: root + server. Client build vem do stage 1 (sem node_modules do React).
RUN rm -f package-lock.json server/package-lock.json && \
    npm install --omit=dev --legacy-peer-deps && \
    cd server && npm install --omit=dev --legacy-peer-deps && cd ..

COPY server/ ./server/
COPY --from=client-builder /app/client/build ./client/build

EXPOSE 3000

RUN mkdir -p /app/server/data /app/server/data/uploads /app/server/uploads && chmod -R 777 /app/server/data /app/server/uploads || true

VOLUME ["/app/server/data", "/app/server/uploads"]

WORKDIR /app/server
CMD ["node", "index.js"]
