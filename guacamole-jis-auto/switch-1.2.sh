#!/bin/bash
set -eu
cd "$(dirname "$0")"
d=/etc/guacamole/extensions
old=jis-kana-auto-1.1.jar
new=jis-kana-auto-1.2.jar
b=/var/backups/guacamole-jis-auto
case "${1:-}" in
  install)
    sha256sum -c SHA256SUMS
    from=$old; to=$new; src=$new
    echo "ecdb3271c6d2d8333a4c87e52364cfd50ea4346201029816f3a52cdf82efd73f  $d/$old" | sha256sum -c -
    install -d -m 700 "$b"
    if test -e "$b/$old"; then cmp "$d/$old" "$b/$old"; else install -m 600 "$d/$old" "$b/$old"; fi
    ;;
  restore)
    from=$new; to=$old; src=$b/$old
    cmp "$new" "$d/$new"
    echo "ecdb3271c6d2d8333a4c87e52364cfd50ea4346201029816f3a52cdf82efd73f  $src" | sha256sum -c -
    ;;
  *) echo "sudo bash switch-1.2.sh install | restore"; exit 2;;
esac
jars=("$d"/jis-kana-auto-*.jar)
[[ ${#jars[@]} == 1 && ${jars[0]} == "$d/$from" && ! -e "$d/$to" ]] || exit 1
tmp=$(mktemp "$d/.jis.XXXXXXXX")
trap 'rm -f "$tmp"' EXIT
install -m 644 "$src" "$tmp"
mv "$tmp" "$d/$from"
mv "$d/$from" "$d/$to" || { install -m 644 "$from" "$d/$from"; exit 1; }
