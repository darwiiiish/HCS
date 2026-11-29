#!/usr/bin/env python3
"""Local, fixed-purpose reboot control. No TCP listener or arbitrary commands."""
import json
import os
from pathlib import Path
import socketserver
import subprocess
from http.server import BaseHTTPRequestHandler

SOCKET = Path('/run/hcs-server-control/control.sock')
REBOOT_REQUIRED = Path('/var/run/reboot-required')
BOOT_ID = Path('/proc/sys/kernel/random/boot_id')
REBOOT_COMMAND = [
    '/usr/bin/systemd-run', '--unit=hcs-admin-reboot', '--on-active=15s',
    '--timer-property=AccuracySec=1s', '--collect',
    '/usr/bin/systemctl', 'reboot',
]


def pending():
    return subprocess.run(
        ['/usr/bin/systemctl', 'is-active', '--quiet', 'hcs-admin-reboot.timer'],
        timeout=3, check=False,
    ).returncode == 0


def status():
    return {'available': True, 'required': REBOOT_REQUIRED.exists(),
            'pending': pending(), 'bootId': BOOT_ID.read_text().strip()}


class Handler(BaseHTTPRequestHandler):
    def address_string(self):
        return 'local-api'

    def setup(self):
        super().setup()
        self.connection.settimeout(5)

    def reply(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path != '/status':
            return self.reply(404, {'error': 'Not found'})
        try:
            self.reply(200, status())
        except (OSError, subprocess.SubprocessError):
            self.reply(503, {'error': 'Restart status unavailable'})

    def do_POST(self):
        if self.path != '/reboot':
            return self.reply(404, {'error': 'Not found'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 64 or self.headers.get('Transfer-Encoding'):
                return self.reply(400, {'error': 'Invalid confirmation'})
            body = json.loads(self.rfile.read(length))
            if not isinstance(body, dict) or set(body) != {'confirm'} or body['confirm'] is not True:
                return self.reply(400, {'error': 'Confirmation required'})
        except (ValueError, OSError):
            return self.reply(400, {'error': 'Invalid confirmation'})
        try:
            current = status()
            if current['pending']:
                return self.reply(202, current)
            if not current['required']:
                return self.reply(409, {'error': 'Restart not required'})
            subprocess.run(REBOOT_COMMAND, check=True, timeout=5, capture_output=True)
            self.log_message('Scheduled a server reboot in 15 seconds')
            self.reply(202, {**current, 'pending': True})
        except (OSError, subprocess.SubprocessError):
            self.reply(503, {'error': 'Restart could not be scheduled'})


def main():
    # The directory is created by systemd, owned by root and the API's group.
    SOCKET.unlink(missing_ok=True)
    with socketserver.UnixStreamServer(str(SOCKET), Handler) as server:
        os.chmod(SOCKET, 0o660)
        server.serve_forever()


if __name__ == '__main__':
    main()
