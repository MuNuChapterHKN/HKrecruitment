#!/usr/bin/env bash

set -euo pipefail

if [[ $# -lt 2 || $# -gt 4 ]]; then
  echo "Usage: academic:validate <directory> <csv> [original|latest] [--local-outliers]" >&2
  exit 1
fi

root="$1"
csv="$2"
shift 2

version="original"

if [[ "${1:-}" == "original" || "${1:-}" == "latest" ]]; then
  version="$1"
  shift
fi

if [[ $# -gt 1 || ( $# -eq 1 && "$1" != "--local-outliers" ) ]]; then
  echo "Invalid validation arguments." >&2
  exit 1
fi

if [[ ! -d "$root" || ! -f "$csv" ]]; then
  echo "Dataset directory or CSV file not found." >&2
  exit 1
fi

pnpm exec tsx scripts/academic/validation-data.ts "$root" "$version" |
  python3 scripts/academic/validate.py "$csv" "$@"
