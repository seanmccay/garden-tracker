# Build on Ubuntu 24.04: Blood needs Clang 16+ and Linux glibc.
# The compiled garden binary currently requires GLIBC_2.38, so the runtime
# image stays on Ubuntu 24.04 as well (Debian bookworm's glibc 2.36 is too old).
FROM ubuntu:24.04 AS build

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        clang \
        curl \
        git \
        libc6-dev \
    && rm -rf /var/lib/apt/lists/*

ENV HOME=/root
ENV PATH="/root/.blood/bin:${PATH}"
RUN curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh -o /tmp/install.sh \
    && sh /tmp/install.sh --version 0.0.19 \
    && blood --version

WORKDIR /src
COPY package.blood package.lock ./
COPY main.blood store.blood pages.blood ./
COPY seed ./seed
RUN blood pkg fetch \
    && blood build -o /out/garden

FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --home /app --shell /usr/sbin/nologin garden \
    && mkdir -p /data /app/seed \
    && chown garden:garden /data /app

COPY --from=build /out/garden /usr/local/bin/garden
COPY seed /app/seed

WORKDIR /app
USER garden
ENV PORT=8080
ENV GARDEN_DB_PATH=/data/garden.db
ENV GARDEN_SEED_DIR=/app/seed
EXPOSE 8080
VOLUME ["/data"]
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=5 \
    CMD curl -fsS "http://127.0.0.1:${PORT}/health" || exit 1
CMD ["garden"]
