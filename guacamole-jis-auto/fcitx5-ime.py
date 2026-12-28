"""Fcitx5 用。XRDP のユーザー端末で --probe または --run を指定する。"""
import argparse
import fcntl
import stat
import os
import re
import subprocess
import sys
import time
from pathlib import Path

from gi.repository import Gio, GLib

ROOT = Path(__file__).resolve().parent
BUS = 'org.freedesktop.DBus'
CTRL = 'org.fcitx.Fcitx.Controller1'
WATCH = 'org.kde.StatusNotifierWatcher'
PROP = 'org.freedesktop.DBus.Properties'
SNI = 'org.kde.StatusNotifierItem'


LABELS = {
    'direct': ('Direct', 'Direct Input', '直接入力'),
    'hiragana': ('Hiragana', 'ひらがな'),
    'katakana_full': ('Full Katakana', 'Full-width Katakana', '全角カタカナ'),
    'katakana_half': ('Half Katakana', 'Half-width Katakana', '半角カタカナ'),
    'alpha_full': ('Full ASCII', 'Full-width ASCII', '全角英数', '全角英数字'),
    'alpha_half': ('Half ASCII', 'Half-width ASCII', '半角英数', '半角英数字'),
}


def canonical(icon):
    if not isinstance(icon, str):
        return ''
    name = icon.rsplit('/', 1)[-1].removeprefix('org.fcitx.Fcitx5.')
    name = re.sub(r'[.](?:png|svg|xpm)$', '', name).removesuffix('-symbolic')
    name = name.replace('-', '_').removeprefix('fcitx_')
    if name.startswith('mozc_'):
        suffix = name[5:]
        if suffix in LABELS:
            return 'fcitx_mozc_' + suffix
    return ''


def describe(icon):
    # ローカルパスやメニュー本文は出力しない。
    if not icon:
        return '-'
    name = icon.rsplit('/', 1)[-1]
    return name if re.fullmatch(r'[a-zA-Z0-9_.-]{1,72}', name) else 'other'


def classify(state, engine, icon, coarse=False):
    if state not in (1, 2):
        return '?'
    if engine.startswith('keyboard-'):
        return 'A'
    if engine != 'mozc':
        return '?'
    known = canonical(icon)
    if known:
        return 'K' if known.startswith(('fcitx_mozc_hiragana', 'fcitx_mozc_katakana')) else 'A'
    return ('K' if state == 2 else 'A') if coarse and not icon else '?'


def display_number(value):
    m = re.fullmatch(r':([0-9]+)(?:[.][0-9]+)?', value)
    return m[1] if m else None


def item_address(item):
    # GNOME AppIndicator v58 は busName@/objectPath を返す。
    name, sep, path = item.partition('/')
    if sep and path != 'StatusNotifierItem':
        return None
    kind = 'path' if sep else 'name'
    if sep and name.endswith('@'):
        name = name[:-1]
        kind = 'gnome'
    if not Gio.dbus_is_name(name):
        return None
    return name, kind


def same_display(pid, display):
    # 同じ UID の別の X セッションにある Fcitx は採用しない。
    with open(f'/proc/{pid}/environ', 'rb') as env:
        for entry in env.read().split(b'\0'):
            if entry.startswith(b'DISPLAY='):
                return display_number(entry[8:].decode('ascii', 'ignore')) == display
    return False


class Reader:
    def __init__(self, bus, display):
        self.bus = bus
        self.display = display
        self.owner = None
        self.item = None
        self.retry = 0
        self.stage = 'init'
        self.match = '-'
        self.ui = '-'

    def call(self, dest, path, interface, method, args=None):
        return self.bus.call_sync(dest, path, interface, method, args, None,
                                  Gio.DBusCallFlags.NO_AUTO_START, 300, None).unpack()[0]

    def dbus(self, method, name):
        return self.call(BUS, '/org/freedesktop/DBus', BUS, method, GLib.Variant('(s)', (name,)))

    def prop(self, name, path, interface, key):
        return self.call(name, path, PROP, 'Get', GLib.Variant('(ss)', (interface, key)))

    def find_item(self):
        self.stage = 'watcher'
        self.match = '-'
        items = self.prop(WATCH, '/StatusNotifierWatcher', WATCH, 'RegisteredStatusNotifierItems')
        parsed = gnome = failed = 0
        for item in items:
            address = item_address(item)
            if not address:
                continue
            name, kind = address
            parsed += 1
            gnome += int(kind == 'gnome')
            try:
                unique = self.dbus('GetNameOwner', name)
                if self.dbus('GetConnectionUnixProcessID', unique) == self.pid:
                    self.match = kind
                    return unique
            except GLib.Error:
                failed += 1
        self.stage = f'no-item total={len(items)} parsed={parsed} gnome={gnome} failed={failed}'
        return None

    def menu_mode(self):
        self.stage = 'menu'
        layout = self.bus.call_sync(
            self.item, '/MenuBar', 'com.canonical.dbusmenu', 'GetLayout',
            GLib.Variant('(iias)', (0, 3, ['icon-name', 'label', 'toggle-state', 'toggle-type'])),
            GLib.VariantType.new('(u(ia{sv}av))'), Gio.DBusCallFlags.NO_AUTO_START,
            300, None).unpack()[1]
        modes = []
        nodes = choices = toggles = labels = 0
        names = set()
        def visit(node, depth):
            nonlocal nodes, choices, toggles, labels
            if depth > 3 or not isinstance(node, (tuple, list)) or len(node) != 3:
                return
            _, props, children = node
            if not isinstance(props, dict) or not isinstance(children, (list, tuple)):
                return
            nodes += 1
            icon = props.get('icon-name', '')
            if isinstance(icon, str) and 'mozc' in icon.lower():
                names.add(describe(icon))
            known = canonical(icon)
            if 'toggle-state' in props:
                toggles += 1
            # 最上段の入力メソッドやグループの名前をモードと誤認しない。
            if depth >= 2 and 'toggle-state' in props:
                title = props.get('label', '')
                label = next(('fcitx_mozc_' + k for k, values in LABELS.items()
                              if title in values), '')
                if label:
                    labels += 1
                if label and known and label != known and props['toggle-state'] == 1:
                    modes.append('')
                known = known or label
            if known:
                choices += 1
                if props.get('toggle-state') == 1:
                    modes.append(known)
            for child in children:
                visit(child, depth + 1)
        visit(layout, 0)
        self.stage = f'menu-{choices}-checked-{len(modes)}'
        self.extra += f' nodes={nodes} toggles={toggles} labels={labels}'
        if not choices:
            self.extra += ' mozc=' + (','.join(sorted(names)[:8]) or '-')
        return modes[0] if len(modes) == 1 else ''

    def status_icon(self):
        if not self.item and time.monotonic() >= self.retry:
            self.retry = time.monotonic() + 3
            self.item = self.find_item()
        if not self.item:
            return ''
        self.stage = 'icon'
        try:
            icon = self.prop(self.item, '/StatusNotifierItem', SNI, 'IconName')
            self.extra = ' raw=' + describe(icon)
        except GLib.Error:
            icon = ''
            self.extra = ' raw=error'
        if classify(2, 'mozc', icon) != '?':
            return canonical(icon)
        return self.menu_mode()

    def read(self, coarse=False):
        try:
            owner = self.dbus('GetNameOwner', 'org.fcitx.Fcitx5')
            if owner != self.owner:
                pid = self.dbus('GetConnectionUnixProcessID', owner)
                if not same_display(pid, self.display):
                    return '?', 'DISPLAY mismatch'
                try:
                    ui = self.call(owner, '/controller', CTRL, 'CurrentUI')
                    self.ui = ui if re.fullmatch(r'[a-zA-Z0-9_-]{1,32}', ui) else '-'
                except GLib.Error:
                    self.ui = '-'
                self.owner, self.pid, self.item, self.retry = owner, pid, None, 0
            state = self.call(owner, '/controller', CTRL, 'State')
            engine = self.call(owner, '/controller', CTRL, 'CurrentInputMethod')
            icon = ''
            self.extra = ''
            if engine == 'mozc':
                try:
                    icon = self.status_icon()
                except GLib.Error as error:
                    reason = Gio.DBusError.get_remote_error(error) or 'unavailable'
                    self.stage += '-' + reason.split('.')[-1][:40]
                    self.item = None
                    self.retry = time.monotonic() + 3
            else:
                self.stage = 'controller'
                self.item = None
                self.match = '-'
                self.retry = 0
            mode = classify(state, engine, icon, coarse)
            safe_icon = icon if re.fullmatch(r'fcitx_mozc_[a-z_-]{1,32}', icon) else ('other' if icon else '-')
            safe_engine = engine if engine == 'mozc' or engine.startswith('keyboard-') else 'other'
            return mode, f'state={state} im={safe_engine} icon={safe_icon} ui={self.ui} source={self.stage} match={self.match}{self.extra}'
        except (GLib.Error, OSError, ValueError):
            self.owner = None
            return '?', 'Fcitx5 D-Bus or DISPLAY unavailable'


def socket_id(path):
    try:
        info = path.lstat()
    except FileNotFoundError:
        return None
    if stat.S_ISSOCK(info.st_mode) and info.st_uid == os.getuid():
        return info.st_dev, info.st_ino, info.st_ctime_ns
    return None


def display_lock(display):
    runtime = Path(os.environ['XDG_RUNTIME_DIR'])
    lock = (runtime / ('jisime-' + display + '.lock')).open('a')
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        lock.close()
        raise SystemExit('この DISPLAY では既に送信中です')
    return lock


def serve(args, display, path, identity):
    reader = Reader(Gio.bus_get_sync(Gio.BusType.SESSION, None), display)
    child = None
    previous = None
    deadline = 0
    check_at = 0
    try:
        if not args.probe:
            child = subprocess.Popen(['/usr/bin/python3', '-I', str(ROOT / 'jisime@tknr/send.py')],
                                     stdin=subprocess.PIPE)
        while True:
            if args.managed and time.monotonic() >= check_at:
                if socket_id(path) != identity:
                    return
                check_at = time.monotonic() + 1
            if child and child.poll() is not None:
                sys.exit('XRDP sender stopped')
            sample = reader.read(args.engine_only)
            mode, detail = sample
            now = time.monotonic()
            if args.probe and (sample != previous or now >= deadline):
                deadline = now + 5
                print(f'mode={mode} {detail}', flush=True)
            if child and (not previous or previous[0] != mode or now >= deadline):
                child.stdin.write(mode.encode('ascii'))
                child.stdin.flush()
                deadline = now + 0.7
            previous = sample
            time.sleep(0.10)
    except BrokenPipeError:
        sys.exit('XRDP sender stopped')
    finally:
        if child:
            try:
                child.stdin.close()
                child.wait(timeout=1)
            except (BrokenPipeError, subprocess.TimeoutExpired):
                child.kill()
                child.wait()


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--probe', action='store_true', help='状態変化と5秒ごとの状態を表示。送信なし')
    group.add_argument('--run', action='store_true', help='jisime へ送信')
    group.add_argument('--managed', action='store_true', help='ユーザーサービス用。XRDP の再接続を待つ')
    parser.add_argument('--engine-only', action='store_true', help='アイコン不在時のみ State で近似')
    args = parser.parse_args()
    display = display_number(os.getenv('DISPLAY', ''))
    if display is None:
        parser.error('XRDP の DISPLAY が必要です')
    path = Path('/run/xrdp/sockdir/xrdpapi_' + display)
    identity = socket_id(path)
    if not identity and not args.managed:
        parser.error('XRDP セッションの端末で実行してください')
    if args.probe:
        return serve(args, display, path, identity)
    with display_lock(display):
        while True:
            if identity:
                serve(args, display, path, identity)
            if not args.managed:
                return
            time.sleep(1)
            identity = socket_id(path)


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        pass
