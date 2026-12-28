"""/usr/bin/python3 -I test-fcitx5.py"""
import runpy
import os
from unittest.mock import patch
from pathlib import Path
from gi.repository import Gio, GLib

mod = runpy.run_path(str(Path(__file__).with_name('fcitx5-ime.py')))
classify = mod['classify']
for suffix in ['hiragana', 'katakana_half', 'katakana_full']:
    assert classify(2, 'mozc', 'fcitx_mozc_' + suffix) == 'K'
for suffix in ['direct', 'alpha_half', 'alpha_full']:
    assert classify(2, 'mozc', 'fcitx_mozc_' + suffix) == 'A'
assert classify(1, 'mozc', '') == '?'
assert classify(1, 'mozc', '', True) == 'A'
assert classify(2, 'mozc', '', True) == 'K'
assert classify(0, 'mozc', 'fcitx_mozc_hiragana') == '?'
assert classify(2, 'other', '') == '?'
assert classify(1, 'keyboard-jp', '') == 'A'
assert classify(2, 'mozc', 'unknown') == '?'
print('OK classification')

class FakeBus:
    icon = 'fcitx_mozc_hiragana'
    tray_pid = os.getpid()
    items = [':1.2/StatusNotifierItem']

    def call_sync(self, dest, path, interface, method, args, reply, flags, timeout, cancel):
        assert flags == Gio.DBusCallFlags.NO_AUTO_START
        if method == 'GetNameOwner':
            return GLib.Variant('(s)', (':1.2' if args.unpack()[0] == ':1.2' else ':1.1',))
        if method == 'GetConnectionUnixProcessID':
            return GLib.Variant('(u)', (self.tray_pid if args.unpack()[0] == ':1.2' else os.getpid(),))
        if method == "CurrentUI":
            return GLib.Variant("(s)", ("classicui",))
        if method == "GetLayout":
            assert path == "/MenuBar" and args.unpack()[:2] == (0, 3)
            children = [GLib.Variant("(ia{sv}av)", (i, {"icon-name": GLib.Variant("s", "fcitx_mozc_"+name), "toggle-state": GLib.Variant("i", 1)}, [])) for i, name in enumerate(getattr(self, "selected", []))]
            return GLib.Variant("(u(ia{sv}av))", (1, (0, {}, [GLib.Variant("(ia{sv}av)", (1, {}, children))])))
        if method == 'State':
            assert path == '/controller'
            return GLib.Variant('(i)', (1,))
        if method == 'CurrentInputMethod':
            return GLib.Variant('(s)', ('mozc',))
        assert method == 'Get'
        if path == '/StatusNotifierWatcher':
            return GLib.Variant('(v)', (GLib.Variant('as', self.items),))
        assert dest == ':1.2' and args.unpack() == ('org.kde.StatusNotifierItem', 'IconName')
        if self.icon is None:
            raise GLib.Error('gone')
        return GLib.Variant('(v)', (GLib.Variant('s', self.icon),))


bus = FakeBus()
with patch.dict(mod['Reader'].read.__globals__, same_display=lambda pid, d: d == '10'):
    assert mod['Reader'](bus, '11').read()[0] == '?'
    reader = mod['Reader'](bus, '10')
    assert reader.read()[0] == 'K'
    bus.icon = 'fcitx_mozc_direct'
    assert reader.read()[0] == 'A'
    bus.icon = None
    assert reader.read()[0] == '?'
    bus.icon = 'fcitx_mozc_hiragana'
    bus.tray_pid += 1
    assert mod['Reader'](bus, '10').read()[0] == '?'
print('OK simulated D-Bus: display, owner, mode, tray loss')
with patch.dict(mod['Reader'].read.__globals__, same_display=lambda pid, d: True):
    bus.tray_pid = os.getpid()
    bus.icon = ''
    reader = mod['Reader'](bus, '10')
    for choices, expected in [([], '?'), (['hiragana'], 'K'), (['alpha_full'], 'A'),
                              (['katakana_half'], 'K'), (['direct', 'hiragana'], '?')]:
        bus.selected = choices
        sample = reader.read()
        assert sample[0] == expected, sample
        assert 'ui=classicui source=menu-' in sample[1]
    with patch.object(reader, 'find_item', side_effect=GLib.Error('no watcher')):
        reader.item, reader.retry = None, 0
        assert reader.read()[0] == '?'
print('OK menu and missing watcher')

# Ubuntu AppIndicator の区切りと標準形式を両方受け付ける。
parse = mod['item_address']
for bad in [':1.2@', ':1.2@@/StatusNotifierItem', ':1.2@/other',
            'bad/StatusNotifierItem', ':1.2/StatusNotifierItem/other', '']:
    assert parse(bad) is None, bad
with patch.dict(mod['Reader'].read.__globals__, same_display=lambda pid, d: True):
    bus.icon = 'fcitx_mozc_hiragana'
    bus.items = [':1.2@/StatusNotifierItem']
    assert not Gio.dbus_is_name(bus.items[0].partition('/')[0])
    reader = mod['Reader'](bus, '10')
    sample = reader.read()
    assert sample[0] == 'K' and 'match=gnome' in sample[1], sample
    bus.icon = 'fcitx_mozc_direct'
    assert reader.read()[0] == 'A'
    bus.icon = ''
    bus.selected = ['katakana_full']
    assert reader.read()[0] == 'K'
    bus.tray_pid += 1
    sample = mod['Reader'](bus, '10').read()
    assert sample[0] == '?' and 'parsed=1 gnome=1' in sample[1], sample
    bus.items = []
    assert 'no-item total=0' in mod['Reader'](bus, '10').read()[1]
    bus.tray_pid = os.getpid()
    bus.items = [':1.2']
    assert 'match=name' in mod['Reader'](bus, '10').read()[1]
print('OK GNOME @/ path, menu fallback, PID mismatch, empty list, name')

for icon in ['mozc-hiragana', 'fcitx-mozc-hiragana-symbolic',
             '/usr/share/icons/fcitx_mozc_hiragana.png', 'mozc-katakana_full.png']:
    assert classify(2, 'mozc', icon) == 'K'
for icon in ['mozc-direct.png', 'fcitx-mozc-alpha-full.svg']:
    assert classify(2, 'mozc', icon) == 'A'
assert classify(2, 'mozc', 'fcitx_mozc_tool') == '?'
assert mod['describe']('/private/path/mozc-direct.png') == 'mozc-direct.png'


class LabelBus(FakeBus):
    icon = 'fcitx_mozc'
    selection = 'ひらがな'

    def call_sync(self, dest, path, interface, method, args, reply, flags, timeout, cancel):
        if method != 'GetLayout':
            return super().call_sync(dest, path, interface, method, args, reply, flags, timeout, cancel)
        assert 'label' in args.unpack()[2]
        item = GLib.Variant('(ia{sv}av)', (2, {'label': GLib.Variant('s', self.selection),
                            'toggle-state': GLib.Variant('i', 1)}, []))
        folder = GLib.Variant('(ia{sv}av)', (1, {}, [item]))
        return GLib.Variant('(u(ia{sv}av))', (1, (0, {}, [folder])))


with patch.dict(mod['Reader'].read.__globals__, same_display=lambda pid, d: True):
    bus = LabelBus()
    reader = mod['Reader'](bus, '10')
    for label, result in [('直接入力', 'A'), ('ひらがな', 'K'), ('全角カタカナ', 'K'),
                          ('Half ASCII', 'A'), ('Unknown', '?')]:
        bus.selection = label
        mode, detail = reader.read()
        assert mode == result and 'raw=fcitx_mozc nodes=3 toggles=1' in detail, detail
        assert label not in detail
print('OK icon aliases, Japanese/English menu, diagnostics')
