#!/bin/sh
# Installs the narrow host-side action used by the admin Restart server button.
# Run with sudo; this installs the service without restarting the machine.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
api_group=${HCS_CONTROL_GROUP:-1000}
install -d -m 755 -o root -g root /usr/local/lib/hcs-server-control
install -m 644 -o root -g root "$here/server_control.py" /usr/local/lib/hcs-server-control/server_control.py
cat > /etc/systemd/system/hcs-server-control.service <<UNIT
[Unit]
Description=HCS admin server restart control
After=local-fs.target

[Service]
User=root
Group=$api_group
RuntimeDirectory=hcs-server-control
RuntimeDirectoryMode=0750
RuntimeDirectoryPreserve=yes
ExecStart=/usr/bin/python3 -I /usr/local/lib/hcs-server-control/server_control.py
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
RestrictAddressFamilies=AF_UNIX
ReadWritePaths=/run/hcs-server-control
UMask=0077

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now hcs-server-control.service
systemctl restart hcs-server-control.service
echo 'HCS server restart control installed; no reboot was requested.'
