"""Exercise the real Unix HTTP handler with reboot execution mocked."""
import http.client
import json
from pathlib import Path
import socket
import socketserver
import subprocess
import tempfile
import threading
import unittest
from unittest.mock import patch

import server_control as control


class Connection(http.client.HTTPConnection):
    def __init__(self, path):
        super().__init__('localhost', timeout=3)
        self.path = path

    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX)
        self.sock.connect(self.path)


class ControlTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        root = Path(self.temp.name)
        self.marker = root / 'reboot-required'
        self.marker.touch()
        boot = root / 'boot-id'
        boot.write_text('test-boot')
        for target, value in [('REBOOT_REQUIRED', self.marker), ('BOOT_ID', boot)]:
            mock = patch.object(control, target, value)
            mock.start()
            self.addCleanup(mock.stop)
        self.pending = patch.object(control, 'pending', return_value=False).start()
        self.run = patch.object(control.subprocess, 'run').start()
        self.addCleanup(patch.stopall)
        self.path = str(root / 'control.sock')
        self.server = socketserver.UnixStreamServer(self.path, control.Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.temp.cleanup)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def request(self, method='POST', path='/reboot', body=None):
        client = Connection(self.path)
        client.request(method, path, json.dumps(body) if body is not None else None,
                       {'Content-Type': 'application/json'})
        response = client.getresponse()
        result = response.status, json.loads(response.read())
        client.close()
        return result

    def test_reading_status_never_schedules_a_restart(self):
        code, result = self.request('GET', '/status')
        self.assertEqual(code, 200)
        self.assertTrue(result['required'])
        self.assertEqual(result['bootId'], 'test-boot')
        self.run.assert_not_called()

    def test_confirmation_must_be_exactly_true(self):
        for body in [None, {}, {'confirm': False}, {'confirm': 1}, {'confirm': 'true'},
                     {'confirm': True, 'command': 'anything'}]:
            with self.subTest(body=body):
                self.assertEqual(self.request(body=body)[0], 400)
        self.run.assert_not_called()

    def test_restart_only_when_required(self):
        self.marker.unlink()
        self.assertEqual(self.request(body={'confirm': True})[0], 409)
        self.run.assert_not_called()

    def test_fixed_delayed_command_and_duplicate_requests(self):
        code, result = self.request(body={'confirm': True})
        self.assertEqual(code, 202)
        self.assertTrue(result['pending'])
        self.run.assert_called_once_with(control.REBOOT_COMMAND, check=True, timeout=5, capture_output=True)
        self.assertIn('--on-active=15s', control.REBOOT_COMMAND)
        self.pending.return_value = True
        self.assertEqual(self.request(body={'confirm': True})[0], 202)
        self.assertEqual(self.run.call_count, 1)

    def test_execution_failure_is_reported(self):
        self.run.side_effect = subprocess.CalledProcessError(1, control.REBOOT_COMMAND)
        self.assertEqual(self.request(body={'confirm': True})[0], 503)

    def test_unrecognised_routes_do_not_execute_anything(self):
        self.assertEqual(self.request(path='/other', body={'confirm': True})[0], 404)
        self.run.assert_not_called()


if __name__ == '__main__':
    unittest.main()
