#!/bin/bash
# FAMS — Start both backend and frontend
set -e

BASE="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$BASE/backend"
FRONTEND="$BASE/frontend"

echo "🚀 Starting FAMS..."

# Install backend deps if needed
if [ ! -d "$BACKEND/.venv" ]; then
  echo "📦 Setting up Python virtual environment..."
  cd "$BACKEND"
  python3 -m venv .venv
  source .venv/bin/activate
  pip install -q -r requirements.txt
fi

# Install frontend deps if needed
if [ ! -d "$FRONTEND/node_modules" ]; then
  echo "📦 Installing frontend dependencies..."
  cd "$FRONTEND"
  npm install
fi

echo ""
echo "──────────────────────────────────────────"
echo " Backend  →  http://localhost:8000"
echo " Frontend →  http://localhost:5173"
echo " API Docs →  http://localhost:8000/docs"
echo ""
echo " Login: admin@fams.in / admin123"
echo "──────────────────────────────────────────"
echo ""

# Start backend in background
cd "$BACKEND"
source .venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

# Start frontend
cd "$FRONTEND"
npm run dev &
FRONTEND_PID=$!

# Trap Ctrl+C
cleanup() {
  echo ""
  echo "Stopping servers..."
  kill $BACKEND_PID $FRONTEND_PID 2>/dev/null
  exit 0
}
trap cleanup INT TERM

wait
