FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY src/server.js src/signer.js ./src/

ENV NODE_ENV=production
ENV PORT=4010
ENV BLOB_DATA_DIR=/data

EXPOSE 4010

CMD ["node", "src/server.js"]
