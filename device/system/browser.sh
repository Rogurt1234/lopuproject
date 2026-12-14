#!/bin/sh
set -eu
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
export WAYLAND_DISPLAY="${WAYLAND_DISPLAY:-wayland-0}"
while [ ! -S "$XDG_RUNTIME_DIR/$WAYLAND_DISPLAY" ]; do sleep 1; done
exec /usr/bin/chromium --ozone-platform=wayland --kiosk --no-first-run --noerrdialogs --disable-infobars --disable-session-crashed-bubble --check-for-update-interval=31536000 --overscroll-history-navigation=0 --disable-pinch --user-data-dir=/var/lib/hommik/chromium http://localhost:8787/ekraan
