#!/bin/bash
set -e

# Stop execution if any command fails

echo "🧹 Cleaning up old Docker containers and volumes..."
cd /home/Net232/docker
docker compose down -v 

echo "🛠️ Rebuilding and starting all services (PostgreSQL, Redis, Rust Server, React Native Client)..."
docker compose up --build -d

echo "✅ All services are starting up! Check logs with: cd docker && docker compose logs -f"
