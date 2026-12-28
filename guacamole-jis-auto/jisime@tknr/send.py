"""GNOME Shell をブロックせず、現在の DISPLAY の chansrv にだけ送る。"""
import ctypes as c
import os
import time


def run(api):
    channel = None
    retry = 0
    count = c.c_uint()
    try:
        while data := os.read(0, 4096):
            mode = data[-1:]
            if mode not in (b'K', b'A', b'?'):
                mode = b'?'
            if not channel:
                if time.monotonic() < retry:
                    continue
                opened_at = time.monotonic()
                retry = opened_at + 3
                channel = api.WTSVirtualChannelOpenEx(0xffffffff, b'jisime', 0)
                if not channel:
                    continue
                # 接続待ちの間に状態が変わった場合は次の通知を待つ。
                if time.monotonic() > opened_at + 0.25:
                    continue
            ok = api.WTSVirtualChannelWrite(channel, mode, 1, c.byref(count))
            if not ok or count.value != 1:
                api.WTSVirtualChannelClose(channel)
                channel = None
    except KeyboardInterrupt:
        # 端末の Ctrl+C は送信側にも届く。通常の終了と同じく finally で閉じる。
        return
    finally:
        if channel:
            api.WTSVirtualChannelClose(channel)


if __name__ == '__main__':
    lib = c.CDLL('/usr/lib/x86_64-linux-gnu/xrdp/libxrdpapi.so.0')
    lib.WTSVirtualChannelOpenEx.argtypes = [c.c_uint, c.c_char_p, c.c_uint]
    lib.WTSVirtualChannelOpenEx.restype = c.c_void_p
    lib.WTSVirtualChannelWrite.argtypes = [c.c_void_p, c.c_char_p, c.c_uint, c.POINTER(c.c_uint)]
    lib.WTSVirtualChannelClose.argtypes = [c.c_void_p]
    run(lib)
