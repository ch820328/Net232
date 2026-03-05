#!/bin/sh
set -e

# If node_modules is empty, run npm install
if [ ! -d "node_modules" ] || [ -z "$(ls -A node_modules)" ]; then
  echo "📦 node_modules is empty or missing. Running npm install..."
  npm install --legacy-peer-deps
fi

echo "🚀 Starting Expo..."
exec npx expo start --clear --web
