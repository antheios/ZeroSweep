# DSRclone — merged single container for the Oracle VM (ALL services, one container).
# Replicates the four Render build/start definitions in render.yaml inside a
# single image: web (Next.js :3000) + api (NestJS :4000) + worker (health shim
# :10001) + ai (FastAPI :8000) + free-scan engine (Flask :8001) + Redis (:6379), behind hosting/proxy.mjs on the
# one public port. Build context = a CLEAN checkout of the ZeroSweep repo at
# origin/main, with this folder's files copied in as hosting/ (see README.md).
FROM node@sha256:c3de60bf2f9dd0ac6370e6117950ff62d6e339527e7472301c9c78a017978392

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      python3 python3-pip redis-server supervisor ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*

# Real scanner binaries (ProjectDiscovery, free, open-source). Plan-time
# health probes the API PATH, so without these every stage falls back to
# the mock adapter. Pinned versions, arch-mapped for arm64 (estate) / amd64.
RUN set -eux; \
    ARCH=$(uname -m | sed 's/aarch64/arm64/;s/x86_64/amd64/'); \
    cd /tmp; \
    curl -fsSL -o subfinder.zip "https://github.com/projectdiscovery/subfinder/releases/download/v2.17.0/subfinder_2.17.0_linux_${ARCH}.zip"; \
    curl -fsSL -o httpx.zip "https://github.com/projectdiscovery/httpx/releases/download/v1.12.0/httpx_1.12.0_linux_${ARCH}.zip"; \
    if [ "$ARCH" = "arm64" ]; then SF_SHA=24913d49dddc1d3a5e99a4a7580da5be980959b9415b96f52c4f7f4124392190; HX_SHA=fd7b123c1dfbc3d69f19f524e4eebcd6ec06b9a6cbd56813c76f11645197331e; else SF_SHA=a39c3e5c7a26ef3c430915c4d6cbf7716a00f26769a75e9405aba796142eba37; HX_SHA=9d8439e8b6c9aa7d1e2314817a392e00d5178da3af5652f7475f88868f418f76; fi; \
    echo "$SF_SHA  subfinder.zip" | sha256sum -c -; \
    echo "$HX_SHA  httpx.zip" | sha256sum -c -; \
    python3 -m zipfile -e subfinder.zip subfinder-bin; \
    python3 -m zipfile -e httpx.zip httpx-bin; \
    install -m 0755 subfinder-bin/subfinder /usr/local/bin/subfinder; \
    install -m 0755 httpx-bin/httpx /usr/local/bin/httpx; \
    rm -rf /tmp/subfinder.zip /tmp/httpx.zip /tmp/subfinder-bin /tmp/httpx-bin; \
    subfinder -version; httpx -version

WORKDIR /app
COPY . .
# Runtime scripts (scripts/start/api-start.sh) call bare `pnpm` — the build
# only ever calls `corepack pnpm`, so without this the API dies at boot with
# "pnpm: command not found". Enable the corepack shims into /usr/local/bin.
RUN corepack enable

# JS deps + Prisma client (Render api/worker build steps, verbatim flags)
RUN corepack prepare pnpm@9.15.0 --activate \
 && NODE_ENV=development corepack pnpm install --frozen-lockfile \
 && corepack pnpm --filter @zerosweep/database exec prisma generate

# AI service deps
RUN pip install --no-cache-dir --break-system-packages --require-hashes -r apps/ai/requirements.txt

# Free Scan engine deps (merged SiteGuard, services/free-scan). Exact pins
# in its requirements.txt; no hashes recorded upstream (see file header).
RUN pip install --no-cache-dir --break-system-packages -r services/free-scan/requirements.txt

# Builds. NEXT_PUBLIC_* are baked into the web bundle at build time, so they
# are set HERE, to same-origin relative paths — the whole point of the merge:
# the browser only ever talks to this one address.
ENV NEXT_PUBLIC_API_BASE_URL="/api/v1" \
    NEXT_PUBLIC_AI_URL="/ai" \
    NEXT_PUBLIC_WORKER_URL="/worker-health"
RUN corepack pnpm --filter @zerosweep/api... build \
 && corepack pnpm --filter @zerosweep/worker... build \
 && corepack pnpm --filter @zerosweep/web... build

ENV NODE_ENV=production PORT=7860
EXPOSE 7860
CMD ["supervisord", "-c", "hosting/supervisord.conf"]
