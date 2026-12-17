#!/bin/bash
set -eu
cd "$(dirname "$0")"
d=/etc/guacamole/extensions
old=jis-kana-auto-1.0.jar
new=jis-kana-auto-1.1.jar
b=/var/backups/guacamole-jis-auto
case "${1:-}" in
  install)
    sha256sum -c SHA256SUMS
    test -f "$d/$old" && test ! -e "$d/$new" || { echo '旧版の設置場所または新版の有無を確認してください'; exit 1; }
    install -d -m 700 "$b"
    if test -e "$b/$old"; then cmp "$d/$old" "$b/$old"; else install -m 600 "$d/$old" "$b/$old"; fi
    install -m 644 "$new" "$d/$new.tmp"
    rm "$d/$old"
    mv "$d/$new.tmp" "$d/$new" || { install -m 644 "$b/$old" "$d/$old"; exit 1; }
    ;;
  restore)
    test -f "$b/$old" && test -f "$d/$new" && test ! -e "$d/$old" || exit 1
    cmp "$new" "$d/$new"
    install -m 644 "$b/$old" "$d/$old"
    rm "$d/$new"
    ;;
  *) echo "sudo bash switch.sh install | restore"; exit 2;;
esac
echo '切替完了。SSH などから sudo systemctl restart tomcat9 を実行してください。'
