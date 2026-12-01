#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# Start (or restart) the throwaway demo host: SSH on 127.0.0.1:2222, user "demo".
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$here/.work"
mkdir -p "$work"
[ -f "$work/id_ed25519" ] || ssh-keygen -q -t ed25519 -N '' -C tomux-demo -f "$work/id_ed25519"
docker build -q -t tomux-demo-host "$here/host" >/dev/null
docker rm -f tomux-demo >/dev/null 2>&1 || true
docker run -d --name tomux-demo --hostname my-server -p 127.0.0.1:2222:22 \
    -v "$work/id_ed25519.pub:/etc/ssh/demo_authorized_keys:ro" tomux-demo-host >/dev/null
for _ in $(seq 30); do
    if ssh -q -i "$work/id_ed25519" -p 2222 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
        -o BatchMode=yes demo@127.0.0.1 true 2>/dev/null; then
        echo "demo host up: ssh -p 2222 demo@127.0.0.1"
        exit 0
    fi
    sleep 1
done
echo "demo host did not come up" >&2
exit 1
