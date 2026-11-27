#!/usr/bin/env bash
# All three takes, each from the post-prep snapshot. Usage: scripts/demo-video/record.sh [store-desktop|store-phone|admin ...]
set -euo pipefail
cd "$(dirname "$0")/../.."
takes=("${@:-store-desktop store-phone admin}")
for take in ${takes[@]}; do
    scripts/demo-video/reset.sh
    case "$take" in
        store-desktop) node scripts/demo-video/store.mjs desktop ;;
        store-phone) node scripts/demo-video/store.mjs phone ;;
        admin) node scripts/demo-video/admin.mjs ;;
    esac
done
scripts/demo-video/reset.sh
