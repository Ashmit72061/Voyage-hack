#!/bin/sh
set -eu
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "VNORA requires Node.js 24 or newer with npm." >&2
  exit 1
fi
exec node scripts/start.mjs "$@"
