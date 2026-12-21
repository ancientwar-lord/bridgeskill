#!/usr/bin/env bash
# Stops any existing servers on ports 8000 / 5173, then starts both the
# BridgeSkill FastAPI backend (port 8000) and Vite frontend (port 5173) together.
# Usage: ./dev.sh  (or: bash dev.sh)

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

if [ -x "$ROOT/.venv/Scripts/python.exe" ]; then
  VENV_PYTHON="$ROOT/.venv/Scripts/python.exe"
elif [ -x "$ROOT/.venv/bin/python" ]; then
  VENV_PYTHON="$ROOT/.venv/bin/python"
else
  echo "Error: Python virtual environment not found in $ROOT/.venv" >&2
  exit 1
fi

stop_port_process() {
  local ports=("$@")
  for port in "${ports[@]}"; do
    if command -v taskkill >/dev/null 2>&1 && command -v netstat >/dev/null 2>&1; then
      # Git Bash / Windows
      local pids
      pids=$(netstat -ano 2>/dev/null | awk -v p=":$port" '$2 ~ p"$" && $4 == "LISTENING" {print $5}' | sort -u)
      for pid in $pids; do
        if [ -n "$pid" ] && [ "$pid" != "0" ] && [ "$pid" != "$$" ]; then
          echo "Stopping existing process on port $port (PID: $pid)..."
          taskkill //F //PID "$pid" >/dev/null 2>&1 || true
        fi
      done
    elif command -v lsof >/dev/null 2>&1; then
      # macOS / Linux
      local pids
      pids=$(lsof -ti "tcp:$port" -sTCP:LISTEN 2>/dev/null || true)
      for pid in $pids; do
        if [ -n "$pid" ] && [ "$pid" != "$$" ]; then
          echo "Stopping existing process on port $port (PID: $pid)..."
          kill -9 "$pid" >/dev/null 2>&1 || true
        fi
      done
    elif command -v fuser >/dev/null 2>&1; then
      fuser -k "${port}/tcp" >/dev/null 2>&1 || true
    fi
  done
}

BACKEND_PID=""
FRONTEND_PID=""
CLEANED_UP=0

cleanup() {
  if [ "$CLEANED_UP" -eq 1 ]; then
    return
  fi
  CLEANED_UP=1

  echo ""
  echo "Stopping BridgeSkill servers..."
  for pid in "$FRONTEND_PID" "$BACKEND_PID"; do
    if [ -n "$pid" ] && kill -0 "$pid" >/dev/null 2>&1; then
      kill "$pid" >/dev/null 2>&1 || true
    fi
  done
  stop_port_process 8000 5173
  echo "Both servers stopped."
}

trap cleanup INT TERM EXIT

# Stop any already-running backend (8000) or frontend (5173) servers first
stop_port_process 8000 5173
sleep 0.4

echo "Starting BridgeSkill Backend (http://127.0.0.1:8000) and Frontend (http://localhost:5173)..."

"$VENV_PYTHON" -m uvicorn api.index:app --host 127.0.0.1 --port 8000 --reload &
BACKEND_PID=$!

npm run dev -- --port 5173 --strictPort --bypass-lock &
FRONTEND_PID=$!

echo "Backend PID: $BACKEND_PID | Frontend PID: $FRONTEND_PID"
echo "Press Ctrl+C to stop both servers."

# Wait until either process exits
while kill -0 "$BACKEND_PID" >/dev/null 2>&1 && kill -0 "$FRONTEND_PID" >/dev/null 2>&1; do
  sleep 0.4
done
