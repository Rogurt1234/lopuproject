#!/bin/sh
set -eu
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
exec dbus-run-session labwc -C /home/hommik/.config/labwc
