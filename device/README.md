# Hommik wall display

The Raspberry Pi agent pairs with a Hommik account, serves the wall display locally and keeps an authorized feed available during short connection outages. The setup supports Raspberry Pi OS Bookworm or newer with Wayland and labwc.

## Build and install

Use the pinned current Trixie image for fresh production units. An existing Bookworm install must already provide packaged Node 20.19+ at `/usr/bin/node`; Bookworm's default Node 18 is rejected before setup changes the system. Setup preserves an existing unit's NetworkManager profiles on the writable partition and selects the minimal console/Wayland boot target on Desktop installs too.

Use a Pi 5 with 4 GB RAM, Touch Display 2 and a 16 GB or larger card. Its native 720×1280 orientation is portrait with rotation zero. Other DSI/HDMI screens need their actual output name and touch-device name in the device config.

```bash
cd device
npm test
npm run check
npm run bundle -- --version 7.0.0 --frontend /absolute/path/to/frontend/dist --out /absolute/path/hommik-7.0.0.tar.gz
```

The bundle builder sorts entries, fixes timestamps (or uses SOURCE_DATE_EPOCH), emits USTAR gzip and prints its checksum/size. It includes only agent code, the supplied frontend and a version manifest. It excludes configuration, credentials, the supervisor and image tooling. It rejects symlinks and oversized/unsafe paths.

On an **ARM64 Linux build host**, install Node 20.19+, curl, xz-utils, util-linux, parted, e2fsprogs, udev and tar, then run:

```bash
sudo bash device/image/build.sh https://your-hommik-host.example /absolute/path/hommik-7.0.0.tar.gz
```

The build verifies the pinned upstream hash, works on its own image file and checks the loop device's backing file before partition operations. It creates a 9 GiB image with firmware, a larger system partition and a separate writable HOMMIKDATA partition. It never accepts a physical disk as its output. Existing output files are preserved. Flash `device/image/build/hommik.img` with Raspberry Pi Imager and verify the resulting image checksum. Do not copy a running device's data partition to manufacture another unit.

The build records installed Debian package versions. For byte-for-byte production rebuilds, retain the input OS image, bundle, package manifest and a snapshot of the apt repositories used by the build. Live apt repositories can change; the script does not claim that unpinned future repositories reproduce an earlier image byte for byte.

For an already flashed fresh Pi, arrange a dedicated writable ext4 partition mounted at `/var/lib/hommik`, copy this directory and the bundle to the Pi, then run:

```bash
sudo bash device/setup.sh --backend https://your-hommik-host.example --bundle /absolute/path/hommik-7.0.0.tar.gz
sudo reboot
```

Setup refuses a missing/shared data mount and never formats an existing disk. It installs Chromium, labwc, NetworkManager, Node and the services. The root-sealing service enables overlayroot and boot write protection through raspi-config, verifies its command-line setting and reboots once. Root/boot changes then require a deliberate maintenance operation. OTA writes only the data partition. The system watchdog and restart services operate independently of frontend JavaScript. [Raspberry Pi overlay documentation](https://www.raspberrypi.com/documentation/computers/configuration.html#enable-or-disable-overlay-file-system)

`image/pi-gen/00-run.sh` is a custom-stage entry for an existing pi-gen build. Its export/partition stage must first provide and mount the third writable data partition at ROOTFS_DIR/var/lib/hommik; the entry deliberately fails without it. Set HOMMIK_DEVICE_SOURCE, HOMMIK_BUNDLE and HOMMIK_BACKEND_URL. The standalone image builder above supplies that partition layout without modifying pi-gen itself.

## First boot and pairing

Ethernet and saved Wi-Fi skip hotspot setup. Otherwise the renderer reads `GET /local/setup/state` and follows `GET /local/setup/events` for the device's Wi-Fi QR and fallback address. The phone joins the temporary WPA2 network and opens the portal. Once online, the same state exposes the private, one-time cloud claim link and its short code. Scan the second QR on the phone or enter the code at `/alusta`. Sign in to claim the screen. The Pi exchanges its credential automatically when the claim succeeds. The test website must be reachable from the phone. For LAN tests, set `PUBLIC_APP_URL` and `VITE_ORIGIN` to the LAN origin and run Vite with `--host 0.0.0.0`.

The local agent binds **127.0.0.1:8787**. Chromium opens `http://localhost:8787/ekraan`; that document request establishes an httpOnly SameSite=Strict local cookie. Privileged API calls require that cookie or the independent local bearer token in `/var/lib/hommik/local-token`. Host, Origin and cross-site checks prevent a remote website or DNS rebinding from accessing device controls. The cloud token is inserted by the agent and never returned to the browser. Account/export/admin APIs and browser registration requests are outside the proxy's scope.

The phone can rename a display, edit its playlist and rotate it independently. `device.settings` reaches the agent over its authenticated stream, applies matching display/touch configuration and is forwarded to the renderer. `revision` detects changes. A missing compositor returns `applied:false,rebootRequired:true`. The four matrices follow the [labwc calibration documentation](https://labwc.github.io/labwc-config.5.html#libinput); wlr-randr changes output transformation, and labwc applies the corresponding absolute-touch matrix. Actual corner alignment must be checked on the fitted display.

## Local configuration and API

The agent reports `timeSynced` and `clockOffsetMs` through the authenticated
`/local/status` object. The display waits for synchronization before showing
the clock. With an RTC battery the initial clock can start closer to the
network time. The agent checks systemd and falls back to chrony tracking.
[timedatectl reference](https://www.freedesktop.org/software/systemd/man/latest/timedatectl.html)
[chrony tracking reference](https://chrony-project.org/doc/latest/chronyc.html#tracking)

`/var/lib/hommik/config.json` holds backendUrl, updateHosts, displayOutput, touchDevice, timezone, wifiInterface and the frontend directory. It contains no account password. Production backend/update URLs require HTTPS. A development exception allows explicit insecure loopback origins only. The update host allowlist must also be configured on the backend using DEVICE_RELEASE_HOSTS. See [the setup API specification](openapi.setup.json) for local setup routes.

NetworkManager credentials stay on the Pi. Connections use argument arrays and a short-lived 0600 passwd-file; passwords are absent from process arguments and logs. NetworkManager's persistent profiles are bind-mounted from the data partition, so Wi-Fi survives a reboot with overlay root. [nmcli activation and password files](https://networkmanager.dev/docs/api/latest/nmcli.html#connection).

DSI uses its sysfs brightness range, HDMI attempts DDC/CI, and unsupported hardware reports an explicit software fallback. The renderer must draw software dimming/clock-only/off states when needed. Night times use the configured device timezone. `performance:auto`, burn-in pixel movement, scene animations, clock-only rendering and gestures are renderer responsibilities; the agent supplies settings and hardware information. Chromium uses native Wayland and its normal Pi Mesa graphics path. No untested GPU override flags or disabled Chromium sandbox are added.

## Offline behavior and factory reset

Only successful permitted GET responses are eligible for cache storage. Cached feeds/weather/prices/images retain their original data time; offline responses set stale when the DTO supports it and include X-Hommik-Offline and X-Data-As-Of. `/local/status` supplies the Estonian/English indicator. Cache storage is bounded (32 MiB/64 JSON entries and 128 MiB/300 WebP images). The frontend must use the indicator and treat expired scene data as offline historical content rather than a live observation.

A feed grants at most a 24-hour owner lease. Its cached data cannot outlive that lease. Ownership generation changes, observed unpair, auth failures and reset wipe personal cache. HTTP 401/403 never falls back to an old owner's feed. An offline device cannot learn that a remote unpair happened until it reconnects; the maximum local exposure is the remaining lease, not an indefinite offline login.

Factory reset uses a single-use 30-second challenge and verifies that four seconds elapsed on the server as well as the reported hold duration. It clears pairing, personal cache, Chromium state and saved Wi-Fi. An offline reset retains only an encrypted pending-reset credential so the next connection can clear cloud ownership and rotate credentials. It does not continue serving owner data or create an anonymous serial-takeover path.

## Recovery, updates and maintenance

The Pi starts its setup hotspot on first boot without a network or after two minutes without Ethernet or saved Wi-Fi on a paired device. It scans before starting the hotspot. Scan results are cached and can be refreshed from the portal. With one radio the hotspot goes away during a connection attempt. If association, DHCP or the HTTPS check fails, reconnect to the same Hommik network to see the error and retry. The hotspot expires after 20 minutes idle. The fallback portal is `http://192.168.88.1`. Its files and Wi-Fi list are served by the Pi with forwarding blocked.

To erase Wi-Fi, pairing and cached personal content, power-cycle three times within roughly 90 seconds. Allow the Pi to begin booting after each reconnect, then cut power before it has run for a minute. A stable boot clears the counter. This requires the boot tracking service and timer installed by `setup.sh`. With an unsynced clock and no RTC, the persisted boot time is approximate.

The backend selects a version, HTTPS URL, SHA-256, byte count and stable rollout cohort. The agent checks that exact manifest and allowlisted redirect targets, enforces download/extraction limits, rejects links/path traversal, stages a versioned release and asks the immutable root supervisor to activate it. The supervisor atomically switches `current`, restarts the user services and rolls back after 120 seconds without renderer health confirmation. Its state is outside the writable app bundle; restarting the supervisor preserves the deadline. The new renderer must call `POST /local/update/healthy` with the actual running version once its scene/UI is healthy. Never auto-confirm merely because Node started.

SSH is masked in production. For physical maintenance, power off, put a `hommik-maintenance` marker and your public SSH key named `hommik-maintenance.pub` on the firmware partition using another computer, and boot. Only that key can access the temporary hommik-maintenance administrator. Remove both files and reboot to leave maintenance mode. Keep the private key off the device. Inspect services with `journalctl --user -u hommik-agent -u hommik-browser`, `journalctl -u hommik-guard`, and `systemctl --user list-timers`. Logs are volatile. Keep `state.json`, `local-token` and active setup links private.

