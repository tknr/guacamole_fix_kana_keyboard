import ctypes
import runpy
import unittest
from unittest.mock import patch
from pathlib import Path

run = runpy.run_path(str(Path(__file__).parent / 'jisime@tknr/send.py'))['run']


class Channel(unittest.TestCase):
    def WTSVirtualChannelOpenEx(self, session, name, flags):
        self.assertEqual((session, name, flags), (0xffffffff, b'jisime', 0))
        self.opens += 1
        return self.opens

    def WTSVirtualChannelWrite(self, channel, value, length, written):
        self.assertEqual(length, 1)
        self.data.append(value)
        ctypes.cast(written, ctypes.POINTER(ctypes.c_uint))[0] = 1
        return channel != 1

    def WTSVirtualChannelClose(self, channel):
        self.closed.append(channel)

    def test_interrupt(self):
        self.opens, self.data, self.closed = 1, [], []
        with patch("os.read", side_effect=[b"K", KeyboardInterrupt()]):
            run(self)
        self.assertEqual(self.data, [b"K"])
        self.assertEqual(self.closed, [2])

    def test_read_error(self):
        with patch("os.read", side_effect=OSError("read failed")):
            with self.assertRaises(OSError):
                run(self)

    def test_send(self):
        self.opens, self.data, self.closed = 0, [], []
        with patch('os.read', side_effect=[b'A', b'K', b'AK', b'X', b'']), \
             patch('time.monotonic', side_effect=[0, 0, 0, 1, 4, 4, 4]):
            run(self)
        self.assertEqual(self.data, [b'A', b'K', b'?'])
        self.assertEqual(self.closed, [1, 2])


if __name__ == '__main__':
    unittest.main()
