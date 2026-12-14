#!/bin/bash
set -euo pipefail
[[ $EUID -eq 0 && $(uname -m) == aarch64 ]] || { echo 'Build on an ARM64 Linux host as root; Windows is not an image build host.' >&2; exit 1; }
ROOT=$(cd -- "$(dirname -- "$0")/.." && pwd)
BACKEND=${1:?Pass HTTPS backend origin}
BUNDLE=$(realpath "${2:?Pass the tested frontend/agent bundle}")
WORK="$ROOT/image/build"
mkdir -p "$WORK"
WORK=$(realpath "$WORK")
[[ $WORK == "$ROOT/image/build" ]] || exit 1
URL=$(node -p "require('$ROOT/image/base-image.json').url")
SHA=$(node -p "require('$ROOT/image/base-image.json').sha256")
ARCHIVE="$WORK/base.img.xz"
if [[ ! -f $ARCHIVE ]]; then curl --fail --location --retry 2 --connect-timeout 15 --output "$ARCHIVE" "$URL"; fi
printf '%s  %s\n' "$SHA" "$ARCHIVE" | sha256sum --check -
IMAGE="$WORK/hommik.img"
[[ ! -e $IMAGE ]] || { echo 'Output already exists; choose a fresh build directory after preserving prior evidence.' >&2; exit 1; }
xz --decompress --stdout "$ARCHIVE" > "$IMAGE"
truncate --size 9G "$IMAGE"
LOOP=$(losetup --find --show --partscan "$IMAGE")
[[ $LOOP == /dev/loop* && $(realpath "$(losetup --noheadings --output BACK-FILE "$LOOP")") == "$IMAGE" ]] || { echo 'Loopback identity check failed.' >&2; exit 1; }
MOUNT="$WORK/root"
mkdir -p "$MOUNT"
cleanup() { for entry in run sys proc dev var/lib/hommik boot/firmware ''; do mountpoint -q "$MOUNT${entry:+/$entry}" && umount -R "$MOUNT${entry:+/$entry}" || true; done; losetup -d "$LOOP"; }
trap cleanup EXIT
parted --script "$LOOP" resizepart 2 6656MiB
parted --script "$LOOP" mkpart primary ext4 6656MiB 100%
partprobe "$LOOP"
udevadm settle
e2fsck -pf "${LOOP}p2" || [[ $? -eq 1 ]]
resize2fs "${LOOP}p2"
mkfs.ext4 -L HOMMIKDATA "${LOOP}p3"
mount "${LOOP}p2" "$MOUNT"
mkdir -p "$MOUNT/boot/firmware" "$MOUNT/var/lib/hommik" "$MOUNT/opt/hommik-device"
mount "${LOOP}p1" "$MOUNT/boot/firmware"
mount "${LOOP}p3" "$MOUNT/var/lib/hommik"
printf '%s\n' 'LABEL=HOMMIKDATA /var/lib/hommik ext4 defaults,noatime 0 2' >> "$MOUNT/etc/fstab"
tar --exclude='./image/build' --exclude='./dist' --exclude='./node_modules' -C "$ROOT" -cf - . | tar -C "$MOUNT/opt/hommik-device" -xf -
cp "$BUNDLE" "$MOUNT/opt/hommik-bundle.tar.gz"
for entry in dev proc sys run; do mount --rbind "/$entry" "$MOUNT/$entry"; mount --make-rslave "$MOUNT/$entry"; done
chroot "$MOUNT" /bin/bash /opt/hommik-device/setup.sh --image --backend "$BACKEND" --bundle /opt/hommik-bundle.tar.gz
find "$MOUNT/etc/ssh" -maxdepth 1 -type f -name 'ssh_host_*key*' -delete
sync
cleanup
trap - EXIT
sha256sum "$IMAGE" > "$IMAGE.sha256"
echo "Built $IMAGE. Flash to a 16GB-or-larger card, complete hardware acceptance, then publish its checksum."
