#!/bin/sh
set -e

echo "Running database migrations..."
node /app/scripts/migrate.ts

echo "Starting DevNotes server..."
exec node /app/server.js
