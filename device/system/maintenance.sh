#!/bin/bash
set -euo pipefail
[[ -f /boot/firmware/hommik-maintenance && -f /boot/firmware/hommik-maintenance.pub ]]
id hommik-maintenance >/dev/null 2>&1 || useradd --create-home --shell /bin/bash hommik-maintenance
passwd -l hommik-maintenance >/dev/null
install -d -m 0700 -o hommik-maintenance -g hommik-maintenance /home/hommik-maintenance/.ssh
install -m 0600 -o hommik-maintenance -g hommik-maintenance /boot/firmware/hommik-maintenance.pub /home/hommik-maintenance/.ssh/authorized_keys
printf '%s\n' 'hommik-maintenance ALL=(ALL) NOPASSWD: ALL' > /etc/sudoers.d/hommik-maintenance
chmod 0440 /etc/sudoers.d/hommik-maintenance
printf '%s\n' 'PasswordAuthentication no' 'KbdInteractiveAuthentication no' 'PermitRootLogin no' 'AllowUsers hommik-maintenance' > /etc/ssh/sshd_config.d/90-hommik-maintenance.conf
systemctl unmask ssh.service ssh.socket
systemctl start ssh.service
