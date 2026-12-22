FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    xvfb xauth libgtk-3-0 libnss3 libxss1 libasound2 libgbm1 libxtst6 libnotify4 \
    libdrm2 libxkbcommon0 dbus ca-certificates libnss3-tools openssl libglib2.0-bin rpm xz-utils binutils && rm -rf /var/lib/apt/lists/*
WORKDIR /app
