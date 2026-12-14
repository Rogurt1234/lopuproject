#!/bin/bash
set -euo pipefail
[[ $(uname -m) == aarch64 && -e /proc/device-tree/model ]] || { echo 'Run on the actual Raspberry Pi.' >&2; exit 1; }
cat /etc/os-release
tr -d '\0' < /proc/device-tree/model
uname -a
labwc --version
chromium --version
wlr-randr
libinput list-devices
findmnt / /var/lib/hommik /boot/firmware
grep 'overlayroot=tmpfs' /proc/cmdline
systemctl is-active hommik-guard.service
systemctl --user is-active hommik-agent.service hommik-browser.service
systemctl --user list-timers hommik-nightly.timer
test -e /dev/watchdog0
test "$(systemctl is-enabled ssh.service 2>/dev/null)" = masked
node -e 'fetch("http://localhost:8787/local/status").then(r=>{if(r.status!==401)process.exit(1)})'
printf '\nManual acceptance still required: tap all four corners at every rotation; unplug Ethernet/Wi-Fi; wait through lease expiry; verify DSI and HDMI brightness/night mode; pull power repeatedly; install a healthy update then a crashing update and time rollback; test touch failure/AP provisioning with a phone; record GPU/FPS/RAM/temperature after 24 hours.\n'
