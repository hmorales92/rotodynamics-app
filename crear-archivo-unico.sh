#!/usr/bin/env bash
# Builds Rotodynamics.html: the whole calculator in ONE file that opens with a
# double-click, offline, without installing anything else.
# Needs Node.js 20 or newer (https://nodejs.org) only to build the file.
set -euo pipefail
cd "$(dirname "$0")/frontend"
if ! command -v npm >/dev/null 2>&1; then
  echo "Node.js is not installed. Get it from https://nodejs.org and run this again." >&2
  exit 1
fi
npm ci --no-audit --no-fund
npm run build:single
cp dist-single/Rotodynamics.html ../Rotodynamics.html
echo
echo "Listo: $(cd .. && pwd)/Rotodynamics.html"
echo "Ábrelo con doble clic (Chrome, Edge o Firefox)."
