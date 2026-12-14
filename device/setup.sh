#!/bin/bash
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run setup as root on Raspberry Pi OS.' >&2; exit 1; }
source /etc/os-release
[[ ${ID:-} == raspbian || ${ID:-} == debian ]] && [[ ${VERSION_ID%%.*} -ge 12 ]] || { echo 'Raspberry Pi OS Bookworm or newer is required.' >&2; exit 1; }
[[ $(dpkg --print-architecture) == arm64 ]] || { echo 'Use 64-bit Raspberry Pi OS.' >&2; exit 1; }
if [[ ${VERSION_ID%%.*} -eq 12 ]]; then
  /usr/bin/node -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit(major>20||major===20&&minor>=19?0:1)' 2>/dev/null || { echo 'Bookworm requires a packaged Node 20.19+ at /usr/bin/node before setup. Use current Raspberry Pi OS Trixie for a fresh production image.' >&2; exit 1; }
fi
SCRIPT_DIR=$(cd -- "$(dirname -- "$0")" && pwd)
BACKEND_URL= BUNDLE= IMAGE_MODE=false DATA_DIR=/var/lib/hommik
while [[ $# -gt 0 ]]; do
  case "$1" in
    --backend) BACKEND_URL=$2; shift 2;;
    --bundle) BUNDLE=$(realpath "$2"); shift 2;;
    --image) IMAGE_MODE=true; shift;;
    *) echo "Unknown setup argument: $1" >&2; exit 1;;
  esac
done
[[ -n $BACKEND_URL && -f $BUNDLE ]] || { echo 'Usage: setup.sh --backend https://your-host --bundle /path/bundle.tar.gz [--image]' >&2; exit 1; }
[[ -e /boot/firmware/config.txt ]] || { echo 'The Raspberry Pi firmware partition is required.' >&2; exit 1; }
mountpoint -q "$DATA_DIR" || { echo 'Mount a dedicated writable ext4 data partition at /var/lib/hommik first. Setup never formats disks.' >&2; exit 1; }
[[ $(findmnt -no SOURCE --target "$DATA_DIR") != "$(findmnt -no SOURCE --target /)" ]] || { echo 'Data must be on its own partition.' >&2; exit 1; }
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends nodejs chromium labwc wlr-randr dbus-user-session dbus-x11 network-manager dnsmasq-base iw nftables ddcutil i2c-tools libinput-tools libpam-systemd sudo openssh-server raspi-config overlayroot ca-certificates fonts-dejavu-core avahi-daemon avahi-utils
node -e 'if(Number(process.versions.node.split(".")[0])<20)process.exit(1)'
id hommik >/dev/null 2>&1 || useradd --create-home --shell /bin/bash hommik
passwd -l hommik >/dev/null
usermod -aG video,render,input,netdev,i2c hommik
KIOSK_UID=$(id -u hommik)
install -d -m 1770 -o root -g hommik "$DATA_DIR"
install -d -m 0700 -o root -g root "$DATA_DIR/guard" "$DATA_DIR/network-profiles"
if [[ $IMAGE_MODE == false && -d /etc/NetworkManager/system-connections ]]; then
  cp -an /etc/NetworkManager/system-connections/. "$DATA_DIR/network-profiles/"
fi
install -d -m 0700 -o hommik -g hommik "$DATA_DIR/releases" "$DATA_DIR/cache" "$DATA_DIR/chromium" "$DATA_DIR/home" "$DATA_DIR/secrets"
if [[ ! -L /home/hommik ]]; then
  cp -a /home/hommik/. "$DATA_DIR/home/"
  mv /home/hommik /home/hommik.initial
  ln -s "$DATA_DIR/home" /home/hommik
fi
install -d -m 0755 /usr/local/lib/hommik/guard /usr/local/libexec /etc/systemd/user /etc/chromium/policies/managed /etc/systemd/system/getty@tty1.service.d /etc/systemd/logind.conf.d /etc/systemd/system.conf.d /etc/udev/rules.d /etc/polkit-1/rules.d /etc/NetworkManager/dnsmasq-shared.d
install -m 0644 "$SCRIPT_DIR/guard/guard.mjs" /usr/local/lib/hommik/guard/guard.mjs
node "$SCRIPT_DIR/scripts/install-bundle.mjs" "$BUNDLE" "$DATA_DIR" "$BACKEND_URL"
chown -R hommik:hommik "$DATA_DIR/releases" "$DATA_DIR/home"
chown hommik:hommik "$DATA_DIR/config.json"
install -m 0755 "$SCRIPT_DIR/system/hotspot.mjs" /usr/local/libexec/hommik-hotspot
install -m 0755 "$SCRIPT_DIR/system/maintenance.sh" /usr/local/libexec/hommik-maintenance
install -m 0755 "$SCRIPT_DIR/system/seal-root.sh" /usr/local/libexec/hommik-seal-root
install -m 0644 "$SCRIPT_DIR/system/boot-tracker.mjs" /usr/local/libexec/hommik-boot-tracker.mjs
install -m 0644 "$SCRIPT_DIR/system/hommik-identity.service" /etc/systemd/system/
install -m 0644 "$SCRIPT_DIR/system/hommik-boot-track.service" "$SCRIPT_DIR/system/hommik-boot-stable.service" "$SCRIPT_DIR/system/hommik-boot-stable.timer" /etc/systemd/system/
install -m 0755 "$SCRIPT_DIR/system/browser.sh" /usr/local/libexec/hommik-browser
install -m 0755 "$SCRIPT_DIR/system/session.sh" /usr/local/libexec/hommik-session
install -m 0644 "$SCRIPT_DIR/system/hommik-agent.service" /etc/systemd/user/
install -m 0644 "$SCRIPT_DIR/system/hommik-browser.service" /etc/systemd/user/
install -m 0644 "$SCRIPT_DIR/system/hommik-nightly.service" /etc/systemd/user/
install -m 0644 "$SCRIPT_DIR/system/hommik-nightly.timer" /etc/systemd/user/
sed "s/@KIOSK_UID@/$KIOSK_UID/g" "$SCRIPT_DIR/system/hommik-guard.service" > /etc/systemd/system/hommik-guard.service
install -m 0644 "$SCRIPT_DIR/system/hommik-maintenance.service" /etc/systemd/system/
install -m 0644 "$SCRIPT_DIR/system/hommik-seal-root.service" /etc/systemd/system/
cat > /etc/systemd/system/getty@tty1.service.d/hommik.conf <<'EOF'
[Service]
ExecStart=
ExecStart=-/sbin/agetty --autologin hommik --noclear %I $TERM
EOF
printf '%s\n' '[Login]' 'NAutoVTs=0' 'ReserveVT=0' 'HandlePowerKey=ignore' 'HandleSuspendKey=ignore' 'HandleLidSwitch=ignore' 'IdleAction=ignore' > /etc/systemd/logind.conf.d/hommik.conf
printf '%s\n' '[Manager]' 'RuntimeWatchdogSec=30s' 'RebootWatchdogSec=2min' > /etc/systemd/system.conf.d/hommik-watchdog.conf
grep -q '^dtparam=watchdog=on$' /boot/firmware/config.txt || printf '\n[all]\ndtparam=watchdog=on\n' >> /boot/firmware/config.txt
grep -q 'consoleblank=0' /boot/firmware/cmdline.txt || sed -i 's/$/ consoleblank=0 vt.global_cursor_default=0/' /boot/firmware/cmdline.txt
printf '%s\n' 'ACTION=="add", SUBSYSTEM=="backlight", RUN+="/bin/chgrp video /sys/class/backlight/%k/brightness", RUN+="/bin/chmod g+w /sys/class/backlight/%k/brightness"' 'ENV{ID_INPUT_KEYBOARD}=="1", ENV{ID_INPUT_TOUCHSCREEN}!="1", ENV{LIBINPUT_IGNORE_DEVICE}="1"' > /etc/udev/rules.d/90-hommik-kiosk.rules
cat > /etc/polkit-1/rules.d/49-hommik-network.rules <<'EOF'
polkit.addRule(function(action, subject) {
  if (subject.user === "hommik" && ["org.freedesktop.NetworkManager.network-control", "org.freedesktop.NetworkManager.settings.modify.system", "org.freedesktop.NetworkManager.wifi.scan"].indexOf(action.id) !== -1) return polkit.Result.YES;
});
EOF
printf '%s\n' 'hommik ALL=(root) NOPASSWD: /usr/bin/systemctl reboot, /usr/local/libexec/hommik-hotspot start, /usr/local/libexec/hommik-hotspot stop' > /etc/sudoers.d/hommik
chmod 0440 /etc/sudoers.d/hommik
visudo -cf /etc/sudoers.d/hommik
install -m 0644 "$SCRIPT_DIR/system/chromium-policy.json" /etc/chromium/policies/managed/hommik.json
printf '%s\n' 'address=/#/192.168.88.1' 'dhcp-option=114,http://192.168.88.1:8080/captive-portal' > /etc/NetworkManager/dnsmasq-shared.d/hommik.conf
grep -q '^/var/lib/hommik/network-profiles ' /etc/fstab || printf '%s\n' '/var/lib/hommik/network-profiles /etc/NetworkManager/system-connections none bind 0 0' >> /etc/fstab
install -d /etc/systemd/system/NetworkManager.service.d
printf '%s\n' '[Unit]' 'RequiresMountsFor=/var/lib/hommik/network-profiles /etc/NetworkManager/system-connections' > /etc/systemd/system/NetworkManager.service.d/hommik.conf
install -d /etc/systemd/journald.conf.d
printf '%s\n' '[Journal]' 'Storage=volatile' 'RuntimeMaxUse=32M' 'MaxRetentionSec=14day' > /etc/systemd/journald.conf.d/hommik.conf
printf '%s\n' 'if [ -z "${WAYLAND_DISPLAY:-}" ] && [ "$(tty)" = /dev/tty1 ]; then exec /usr/local/libexec/hommik-session; fi' > "$DATA_DIR/home/.bash_profile"
install -d -m 0755 "$DATA_DIR/home/.config/labwc"
install -m 0755 "$SCRIPT_DIR/system/autostart" "$DATA_DIR/home/.config/labwc/autostart"
cat > "$DATA_DIR/home/.config/labwc/environment" <<'EOF'
XCURSOR_SIZE=1
XDG_CURRENT_DESKTOP=labwc
MOZ_ENABLE_WAYLAND=1
EOF
node "$SCRIPT_DIR/scripts/initial-rotation.mjs" "$DATA_DIR/home/.config/labwc"
chown -R hommik:hommik "$DATA_DIR/home"
ln -sfn /usr/share/zoneinfo/Europe/Tallinn /etc/localtime
timedatectl set-ntp true || printf '%s\n' 'Enable a time synchronization service before deploying the display.' >&2
systemctl enable getty@tty1.service hommik-guard.service hommik-maintenance.service hommik-identity.service hommik-boot-track.service hommik-boot-stable.timer hommik-seal-root.service NetworkManager.service
systemctl set-default multi-user.target
systemctl disable display-manager.service 2>/dev/null || true
systemctl disable ssh.service ssh.socket 2>/dev/null || true
systemctl mask ssh.service ssh.socket
install -d -m 0755 /var/lib/systemd/linger "$DATA_DIR/home/.config/systemd/user/default.target.wants" "$DATA_DIR/home/.config/systemd/user/timers.target.wants"
touch /var/lib/systemd/linger/hommik
ln -sfn /etc/systemd/user/hommik-agent.service "$DATA_DIR/home/.config/systemd/user/default.target.wants/hommik-agent.service"
ln -sfn /etc/systemd/user/hommik-nightly.timer "$DATA_DIR/home/.config/systemd/user/timers.target.wants/hommik-nightly.timer"
chown -R hommik:hommik "$DATA_DIR/home/.config/systemd"
dpkg-query -W -f='${binary:Package}\t${Version}\n' > "$DATA_DIR/installed-packages.tsv"
echo 'Setup complete. Print the private setup-label.txt, remove maintenance markers and reboot. Overlay sealing runs at first boot, then reboots once.'
if [[ $IMAGE_MODE == false ]]; then systemctl daemon-reload; fi
