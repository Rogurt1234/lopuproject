#!/bin/bash
set -euo pipefail
: "${HOMMIK_DEVICE_SOURCE:?Set the device source directory}"
: "${HOMMIK_BUNDLE:?Set an existing validated bundle}"
: "${HOMMIK_BACKEND_URL:?Set the production HTTPS origin}"
install -d "$ROOTFS_DIR/opt/hommik-device"
cp -a "$HOMMIK_DEVICE_SOURCE/." "$ROOTFS_DIR/opt/hommik-device/"
install -m 0644 "$HOMMIK_BUNDLE" "$ROOTFS_DIR/opt/hommik-bundle.tar.gz"
on_chroot <<EOF
/bin/bash /opt/hommik-device/setup.sh --image --backend '$HOMMIK_BACKEND_URL' --bundle /opt/hommik-bundle.tar.gz
EOF
