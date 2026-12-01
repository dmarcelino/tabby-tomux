#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# Demo host start: a background "web app" writing an access log, then sshd.
set -eu
log=/home/demo/app/logs/app.log
su demo -s /bin/bash -c "mkdir -p /home/demo/app/logs && : > $log"
su demo -s /bin/bash -c '
    paths=(/ /api/orders /api/orders/42 /api/users/me /login /static/app.js /api/search?q=chair /health)
    codes=(200 200 200 200 201 204 304 404)
    while true; do
        p=${paths[$((RANDOM % ${#paths[@]}))]}
        c=${codes[$((RANDOM % ${#codes[@]}))]}
        printf "%s 10.0.0.%d GET %s %s %dms\n" "$(date +%H:%M:%S)" $((RANDOM % 250 + 2)) "$p" "$c" $((RANDOM % 180 + 3)) >> '"$log"'
        sleep 0.$((RANDOM % 7 + 2))
    done
' &
exec /usr/sbin/sshd -D -e
