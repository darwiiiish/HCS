#!/bin/sh
# Installs collect.py as a systemd service that starts with the machine.
#
#   sudo infra/server-health/install.sh            # as the user that runs Docker
#
# Writes the server's vitals to $SERVER_HEALTH_DIR/health.json (default
# /var/lib/hcs-health) every 15 s. Set the same SERVER_HEALTH_DIR in the
# stack's .env, so the API mounts that folder (docker-compose.yml).
set -eu
here=$(cd "$(dirname "$0")" && pwd)
stack=$(cd "$here/../.." && pwd)
user=${SUDO_USER:-$(id -un)}
out=$(grep -E '^SERVER_HEALTH_DIR=' "$stack/.env" 2>/dev/null | cut -d= -f2- || true)
out=${out:-/var/lib/hcs-health}

mkdir -p "$out"
chown "$user" "$out"

cat > /etc/systemd/system/hcs-health.service <<UNIT
[Unit]
Description=HCS server vitals for the admin website (infra/server-health)
After=docker.service
Wants=docker.service

[Service]
User=$user
SupplementaryGroups=docker
ExecStart=/usr/bin/python3 $here/collect.py --out $out --env $stack/.env
Restart=always
RestartSec=10
Nice=10

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now hcs-health.service
systemctl restart hcs-health.service
echo "hcs-health running; writing $out/health.json"
