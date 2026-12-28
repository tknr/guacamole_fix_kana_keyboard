import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {getInputSourceManager} from 'resource:///org/gnome/shell/ui/status/keyboard.js';
import {classify} from './mode.js';

export default class JisIme extends Extension {
    enable() {
        const display = /^:(\d+)(?:\.\d+)?$/.exec(GLib.getenv('DISPLAY') ?? '');
        if (!display || GLib.getenv('XDG_SESSION_TYPE') === 'wayland') return;
        const ready = () => GLib.file_test('/run/xrdp/sockdir/xrdpapi_' + display[1],
            GLib.FileTest.EXISTS);
        if (!ready()) {
            this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 5, () => {
                if (!ready()) return GLib.SOURCE_CONTINUE;
                this._timer = 0;
                this._start();
                return GLib.SOURCE_REMOVE;
            });
            return;
        }
        this._start();
    }

    _start() {
        this._manager = getInputSourceManager();
        this._process = Gio.Subprocess.new(['/usr/bin/python3', '-I', this.path + '/send.py'],
            Gio.SubprocessFlags.STDIN_PIPE);
        this._signal = this._manager.connect('current-source-changed', () => this._send());
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 750, () => {
            this._send();
            return GLib.SOURCE_CONTINUE;
        });
        this._send();
    }

    _send() {
        if (!this._process) return;
        if (this._busy) { this._pending = true; return; }
        this._pending = false;
        let mode = '?';
        try { mode = classify(this._manager.currentSource); } catch (_) { /* 不明 */ }
        const child = this._process;
        this._busy = true;
        child.get_stdin_pipe().write_bytes_async(new GLib.Bytes(new TextEncoder().encode(mode)),
            GLib.PRIORITY_DEFAULT, null, (output, result) => {
                try { output.write_bytes_finish(result); }
                catch (_) {
                    if (this._process === child) {
                        console.warn('JIS Mozc: 送信プロセス停止。拡張を再度有効にしてください。');
                        this.disable();
                    }
                }
                if (this._process === child) {
                    this._busy = false;
                    if (this._pending) this._send();
                }
            });
    }

    disable() {
        if (this._timer) GLib.Source.remove(this._timer);
        if (this._signal) this._manager.disconnect(this._signal);
        this._process?.force_exit();
        this._timer = this._signal = 0;
        this._manager = this._process = null;
        this._busy = false;
    }
}
