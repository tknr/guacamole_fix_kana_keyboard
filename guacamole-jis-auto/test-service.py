"""XRDP・実際のユーザーサービスに接続せずに検証する。"""
import os
from pathlib import Path
import runpy
import stat
import subprocess
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch, Mock

root = Path(__file__).resolve().parent
mod = runpy.run_path(str(root / 'fcitx5-ime.py'))['main'].__globals__


class Service(unittest.TestCase):
    def test_lock(self):
        with tempfile.TemporaryDirectory() as t, patch.dict(os.environ, XDG_RUNTIME_DIR=t):
            lock = mod['display_lock']
            with lock('10'), lock('11'):
                with self.assertRaises(SystemExit):
                    lock('10')
            with lock('10'):
                pass

    def test_owner(self):
        path = Mock()
        info = path.lstat.return_value
        info.st_mode = stat.S_IFSOCK
        info.st_uid = os.getuid() + 1
        self.assertIsNone(mod['socket_id'](path))
        info.st_uid = os.getuid()
        self.assertIsNotNone(mod['socket_id'](path))
        info.st_mode = stat.S_IFREG
        self.assertIsNone(mod['socket_id'](path))

    def test_wait_and_reconnect(self):
        with tempfile.TemporaryDirectory() as t, patch.dict(os.environ, DISPLAY=':10.0', XDG_RUNTIME_DIR=t), \
             patch('sys.argv', ['fcitx5-ime.py', '--managed']), patch('time.sleep'), \
             patch.dict(mod, socket_id=Mock(side_effect=[None, 10, None, 11, KeyboardInterrupt()]),
                        serve=Mock()):
            with self.assertRaises(KeyboardInterrupt):
                mod['main']()
            self.assertEqual([c.args[-1] for c in mod['serve'].call_args_list], [10, 11])

    def test_replace_socket(self):
        args = SimpleNamespace(managed=True, probe=False, engine_only=False)
        with patch.dict(mod, Gio=Mock(), Reader=Mock(), socket_id=Mock(side_effect=[1, 2])), \
             patch('subprocess.Popen') as spawn, patch('time.sleep'), \
             patch('time.monotonic', side_effect=[1, 1, 1, 3, 4, 4]):
            mod['Reader'].return_value.read.return_value = ('K', '')
            child = spawn.return_value
            child.poll.return_value = None
            mod['serve'](args, '10', None, 1)
            child.stdin.write.assert_called_once_with(b'K')
            child.stdin.close.assert_called_once()
            child.wait.assert_called_once()
            child.poll.return_value = 1
            mod['socket_id'].side_effect = [1]
            with self.assertRaises(SystemExit):
                mod['serve'](args, '10', None, 1)

    def test_control(self):
        # 一時 HOME と疑似 systemctl。テスト用コピーのみでソケット判定を置換。
        with tempfile.TemporaryDirectory() as tmp:
            t = Path(tmp)
            script = (root / 'ime-service.sh').read_text().replace(
                '[[ -S "$socket" && -O "$socket" && ! -L "$socket" ]]', '[[ $id == 10 ]]')
            for name in ['jisime@.service', 'jisime.desktop', 'fcitx5-ime.py', 'jisime@tknr']:
                (t / name).symlink_to(root / name)
            (t / 'ime-service.sh').write_text(script)
            (t / 'SHA256SUMS').write_text(subprocess.check_output(
                ['sha256sum', 'fcitx5-ime.py'], cwd=t, text=True))
            fake = t / 'systemctl'
            fake.write_text('#!/bin/bash\necho "$*" >> "$HOME/ctl"\n')
            fake.chmod(0o700)
            def call(action, display=':10.0', check=True):
                return subprocess.run(['bash','ime-service.sh',action], cwd=t,
                    env=dict(HOME=tmp, PATH=tmp+':/usr/bin:/bin', DISPLAY=display),
                    capture_output=True, check=check)
            call('install')
            self.assertNotEqual(call('install', check=False).returncode, 0)
            call('login', ':0')
            call('login')
            call('status')
            self.assertEqual((t/'ctl').read_text().count('start jisime@10.service'), 2)
            self.assertNotIn('jisime@0', (t/'ctl').read_text())
            call('uninstall')
            self.assertFalse((t/'.local/share/guac-jisime').exists())


if __name__ == '__main__':
    unittest.main()
