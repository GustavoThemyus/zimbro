#!/usr/bin/env bash
# Starts the API for local development. Works from any shell (bash, fish, zsh): ./dev.sh
# Loads backend/.env.local (VAPID keys etc.) when present and points at the dev Postgres on 5433.
set -euo pipefail
cd "$(dirname "$0")"
if [ -f .env.local ]; then set -a; . ./.env.local; set +a; fi
export DATABASE_URL="${DATABASE_URL:-jdbc:postgresql://localhost:5433/zimbro}"
exec ./mvnw spring-boot:run
