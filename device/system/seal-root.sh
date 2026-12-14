#!/bin/bash
set -euo pipefail
mountpoint -q /var/lib/hommik
[[ -x /usr/bin/raspi-config ]]
raspi-config nonint do_overlayfs 0
grep -q 'overlayroot=tmpfs' /boot/firmware/cmdline.txt
touch /var/lib/hommik/root-sealed
sync
systemctl reboot
