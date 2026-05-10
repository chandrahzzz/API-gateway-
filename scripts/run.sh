#!/usr/bin/env bash
set -e

COMPOSE="docker compose"

case "$1" in
  start)
    echo "🚀  Starting API Gateway..."
    $COMPOSE up -d --build
    echo ""
    echo "✅  Running!"
    echo "   Dashboard  → http://localhost"
    echo "   API Docs   → http://localhost:8001/docs"
    echo "   Default login: admin@gateway.local / Admin@Secure123"
    ;;
  stop)
    echo "🛑  Stopping..."
    $COMPOSE down
    ;;
  logs)
    $COMPOSE logs -f ${2:-backend}
    ;;
  reset)
    echo "⚠️  This will DELETE all data. Ctrl+C to abort."
    sleep 3
    $COMPOSE down -v
    echo "Done."
    ;;
  status)
    $COMPOSE ps
    ;;
  *)
    echo "Usage: $0 {start|stop|logs|reset|status}"
    exit 1
    ;;
esac
