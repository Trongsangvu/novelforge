#!/usr/bin/env bash
# On-server deployment for novelforge-server (PM2: api + worker).
# Usage: APP_DIR=~/novelforge/novelforge-server BRANCH=main ./deploy.sh
# The server checkout is treated as disposable: local changes there are discarded.
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/novelforge/novelforge-server}"
BRANCH="${BRANCH:-main}"

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$1"; }

step "Moving to ${APP_DIR}"
cd "${APP_DIR}"

step "Updating code to origin/${BRANCH}"
git fetch origin "${BRANCH}"
git checkout --quiet "${BRANCH}"
git reset --hard "origin/${BRANCH}"

step "Installing dependencies"
corepack enable >/dev/null 2>&1 || true
yarn install --immutable

step "Generating Prisma Client"
yarn prisma:generate

step "Applying database migrations"
NODE_ENV=production yarn prisma:deploy

step "Reloading PM2 processes"
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save

step "Deployed $(git rev-parse --short HEAD): $(git log -1 --pretty=%s)"
