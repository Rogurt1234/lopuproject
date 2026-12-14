#!/bin/bash
set -eu
cd -- "$(dirname -- "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo 'Install Node.js 24 LTS from https://nodejs.org/en/download'
  read -r -p 'Press Enter to close. '
  exit 1
fi
exec node ops/school.mjs
