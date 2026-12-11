#!/usr/bin/env bash
set -euo pipefail

# Usage: VPS_HOST=user@your-vps-ip VPS_DIR=/opt/devnotes ./deploy.sh
VPS_HOST="${VPS_HOST:?Set VPS_HOST (e.g. dev@1.2.3.4)}"
VPS_DIR="${VPS_DIR:-/opt/devnotes}"

ssh "${VPS_HOST}" "bash -se" <<EOF
set -euo pipefail
cd "${VPS_DIR}"
git pull --ff-only
SHA="\$(git rev-parse --short HEAD)"
echo "Building DevNotes image for commit \${SHA}..."
IMAGE_TAG="\${SHA}" docker compose -f docker/docker-compose.yml build
docker tag "devnotes:\${SHA}" "devnotes:latest"
IMAGE_TAG="\${SHA}" docker compose -f docker/docker-compose.yml up -d
docker compose -f docker/docker-compose.yml ps
EOF
