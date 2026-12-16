#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
[ "$EUID" = 0 ] || { echo 'sudo で実行してください'; exit 1; }
case "${1:-}" in
 qemu)
    d=/usr/share/qemu/keymaps
    umask 022
    python3 -I maps.py qemu "$d/ja" "$d/ja-kana"
    ;;
 rdp)
    target=/usr/lib/x86_64-linux-gnu/libguac-client-rdp.so.0.0.0
    lib=build/staged$target
    d=/etc/systemd/system/guacd.service.d
    conf=$d/85-jis-kana.conf
    test -f "$target" && test -s "$lib" || exit 1
    grep -aFq ja-jp-kana "$lib"
    [ "$(dpkg-query -W -f='${Version}' libguac-client-rdp0t64)" = 1.3.0-1.3ubuntu1 ] || exit 1
    systemctl cat guacd.service >/dev/null
    [ ! -e "$conf" ] && [ ! -e /opt/guac-jis-kana ] || exit 1
    mkdir -p "$d"
    mkdir -m755 /opt/guac-jis-kana
    install -m644 "$lib" /opt/guac-jis-kana/rdp.so
    (set -C; printf '[Service]\nBindReadOnlyPaths=/opt/guac-jis-kana/rdp.so:%s\n' "$target" > "$conf")
    systemctl daemon-reload
    echo '接続終了後 sudo systemctl restart guacd を実行してください'
    ;;
 *) echo 'sudo bash install.sh qemu または rdp';exit 2;;
esac
