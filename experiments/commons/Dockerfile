# Commons, built and run from this folder:
#
#   docker build -t commons experiments/commons
#   docker run -p 3000:3000 -v commons-data:/data \
#     -e GROUP_DID=did:plc:... -e PUBLIC_URL=https://example.com -e ORIGIN=https://example.com commons
#
# The app keeps only OAuth sessions, in a SQLite file under /data.

FROM node:24-slim AS build
WORKDIR /srv
COPY community.config.ts ./
COPY lexicons ./lexicons
COPY app/package.json app/package-lock.json ./app/
RUN cd app && npm ci
COPY app ./app
RUN cd app && npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /srv/app
ENV NODE_ENV=production DATA_DIR=/data PORT=3000
COPY --from=build /srv/app/package.json ./
COPY --from=build /srv/app/node_modules ./node_modules
COPY --from=build /srv/app/build ./build
RUN mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 3000
USER node
CMD ["node", "build"]
