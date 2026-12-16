# sipp-harness: SIPp plus a web portal to build and run scenarios, both sides of a call.
#
#   sipp     SIPp from the GitHub release tarball (sha256-checked), with OpenSSL (TLS) and pcap (RTP play)
#   web      the portal (React, Vite), built to static files
#   api      the API (Fastify, TypeScript), built to dist/
#   runtime  Node 24 on Debian trixie, SIPp, ffmpeg (converts uploaded audio), the API serving the portal

ARG DEBIAN=debian:trixie
ARG NODE=node:24-trixie-slim

FROM ${DEBIAN} AS sipp
ARG SIPP_VERSION=3.8.0
ARG SIPP_SHA256=a3e3993bf9369caaae1f5366507d429acb9669dcf678cfacfd01c907102f74c3
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ca-certificates curl build-essential cmake pkg-config libssl-dev libpcap-dev libncurses-dev \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /src
RUN curl -fsSL -o sipp.tar.gz \
      "https://github.com/SIPp/sipp/releases/download/v${SIPP_VERSION}/sipp-${SIPP_VERSION}.tar.gz" \
 && echo "${SIPP_SHA256}  sipp.tar.gz" | sha256sum -c - \
 && tar -xzf sipp.tar.gz --strip-components=1 && rm sipp.tar.gz
RUN cmake . -DUSE_SSL=1 -DUSE_PCAP=1 -DUSE_SCTP=0 -DUSE_GSL=0 \
 && make -j"$(nproc)" && strip sipp && ./sipp -v | grep -m1 SIPp

FROM ${NODE} AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM ${NODE} AS api
WORKDIR /api
COPY api/package.json api/package-lock.json ./
RUN npm ci
COPY api/ ./
RUN npm run build && npm prune --omit=dev

FROM ${NODE} AS runtime
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      libssl3t64 libpcap0.8t64 libncurses6 ffmpeg openssl tini \
 && rm -rf /var/lib/apt/lists/*
COPY --from=sipp /src/sipp /usr/local/bin/sipp
WORKDIR /opt/sipp-harness
COPY --from=api /api/node_modules api/node_modules
COPY --from=api /api/dist api/dist
COPY --from=api /api/package.json api/package.json
COPY --from=web /web/dist web
COPY media seed/media
COPY scenarios/imported seed/scenarios/imported
COPY docker/entrypoint.sh /usr/local/bin/sipp-harness-entrypoint
ENV NODE_ENV=production \
    SIPP_API_HOST=0.0.0.0 \
    SIPP_API_PORT=3000 \
    SIPP_API_DATA_DIR=/var/lib/sipp-harness \
    SIPP_API_WEB_DIR=/opt/sipp-harness/web \
    SIPP_API_SEED_DIR=/opt/sipp-harness/seed \
    SIPP_API_SIPP_BIN=/usr/local/bin/sipp
VOLUME /var/lib/sipp-harness
WORKDIR /opt/sipp-harness/api
ENTRYPOINT ["tini", "--", "sipp-harness-entrypoint"]
CMD ["node", "--disable-warning=ExperimentalWarning", "dist/server.js"]
