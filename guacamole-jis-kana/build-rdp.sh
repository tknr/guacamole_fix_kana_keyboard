#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
[ "$EUID" != 0 ] || { echo '一般ユーザーで実行してください'; exit 1; }
base=$PWD
pkg=libguac-client-rdp0t64
ver=$(dpkg-query -W -f='${Version}' "$pkg")
[ "$ver" = 1.3.0-1.3ubuntu1 ] || { echo "対象外 $ver"; exit 1; }
src=$(dpkg-query -W -f='${source:Package}' "$pkg")
mkdir build
cd build
apt-get source "$src=$ver"
cd */src/protocols/rdp/keymaps
name=ja_jp_qwerty.keymap
python3 "$base/maps.py" rdp "$name" "$name.new"
mv "$name.new" ja_jp_kana.keymap
for file in ../Makefile.am ../Makefile.in; do
    [ -f "$file" ] || continue
    sed -i 's@$(srcdir)/keymaps/ja_jp_qwerty.keymap@& $(srcdir)/keymaps/ja_jp_kana.keymap@g' "$file"
done
grep -q 'ja_jp_kana.keymap' ../Makefile.am
python3 "$base/check.py"
cd ../../../..
dpkg-buildpackage -b -uc -us -j2
cd ..
debs=(libguac-client-rdp0t64_*_amd64.deb)
[ "${#debs[@]}" = 1 ]
dpkg-deb -x "${debs[0]}" staged
lib=staged/usr/lib/x86_64-linux-gnu/libguac-client-rdp.so.0.0.0
test -s "$lib"
grep -aFq ja-jp-kana "$lib" || { echo '新しいキー定義がありません'; exit 1; }
echo "ビルド完了 $PWD/$lib"
