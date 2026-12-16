#!/bin/bash
set -euo pipefail
[ "$EUID" = 0 ] || exit 1
case "${1:-}" in
 rdp)
  conf=/etc/systemd/system/guacd.service.d/85-jis-kana.conf
  grep -qxF 'BindReadOnlyPaths=/opt/guac-jis-kana/rdp.so:/usr/lib/x86_64-linux-gnu/libguac-client-rdp.so.0.0.0' "$conf"
  rm "$conf"
  systemctl daemon-reload
  echo '接続終了後 sudo systemctl restart guacd を実行してください'
  echo '復旧確認後 sudo rm /opt/guac-jis-kana/rdp.so && sudo rmdir /opt/guac-jis-kana'
  ;;
 qemu)
  cd /usr/share/qemu/keymaps
  cmp <(sed -E 's/^backslash([[:space:]]+0x7[dD])/U00A5\1/' ja) ja-kana
  rm ja-kana;;
 *) exit 2;;
esac
