#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
app="$HOME/.local/share/guac-jisime"
unit="$HOME/.config/systemd/user/jisime@.service"
desk="$HOME/.config/autostart/guac-jisime.desktop"
fail(){ echo "$*" >&2; exit 1; }
ctl(){ systemctl --user "$@"; }
display_id(){
    [[ ${DISPLAY:-} =~ ^:([0-9]+)([.][0-9]+)?$ ]] || return 1
    id=${BASH_REMATCH[1]}
    socket="/run/xrdp/sockdir/xrdpapi_$id"
    service="jisime@$id.service"
}
owned(){ [[ -S "$socket" && -O "$socket" && ! -L "$socket" ]]; }
case "${1:-}" in
  login)
    display_id || exit 0
    [[ ${XDG_SESSION_TYPE:-x11} == x11 ]] || exit 0
    # GNOME の自動起動環境では XRDP_SESSION が未設定の場合がある。
    for ((i=0;i<30;i++)); do
        if owned; then exec systemctl --user start "$service"; fi
        [[ ${XRDP_SESSION:-} == 1 || $id -ge 10 ]] || exit 0
        sleep 1
    done
    exit 0 ;;
  install)
    (( EUID != 0 )) || fail 'sudo を使わず実行してください'
    [[ $HOME =~ ^/[a-zA-Z0-9_./\ -]+$ ]] || fail 'HOME のパスが未対応です'
    for p in "$app" "$unit" "$desk"; do
        [[ ! -e $p && ! -L $p ]] || fail "既存ファイルを保護して中止: $p"
    done
    display_id && owned || fail 'XRDP 内の端末で実行してください'
    sha256sum -c SHA256SUMS
    ctl show -p Version >/dev/null
    /usr/bin/python3 -I -c 'from gi.repository import Gio, GLib'
    umask 077
    mkdir -p "$(dirname "$app")" "$(dirname "$unit")" "$(dirname "$desk")"
    mkdir "$app"
    trap 'rm -f "$app"/{fcitx5-ime.py,ime-service.sh,jisime@.service,jisime.desktop,manifest,jisime@tknr/send.py}; rmdir "$app/jisime@tknr" "$app" 2>/dev/null || true' ERR
    mkdir "$app/jisime@tknr"
    install -m 600 fcitx5-ime.py ime-service.sh jisime@.service "$app/"
    install -m 600 jisime@tknr/send.py "$app/jisime@tknr/"
    sed "s|@HOME@|$HOME|g" jisime.desktop > "$app/jisime.desktop"
    (cd "$app"; sha256sum fcitx5-ime.py ime-service.sh jisime@.service jisime.desktop jisime@tknr/send.py >manifest)
    trap - ERR
    (set -C; cat "$app/jisime@.service" > "$unit"; cat "$app/jisime.desktop" > "$desk")
    ctl daemon-reload
    ctl start "$service"
    echo "$service を開始しました" ;;
  uninstall)
    (( EUID != 0 )) || fail 'sudo を使わず実行してください'
    (cd "$app"; sha256sum -c manifest)
    cmp "$app/jisime@.service" "$unit"
    cmp "$app/jisime.desktop" "$desk"
    ctl stop 'jisime@*.service'
    rm "$desk" "$unit"
    ctl daemon-reload
    rm "$app"/{fcitx5-ime.py,ime-service.sh,jisime@.service,jisime.desktop,manifest,jisime@tknr/send.py}
    rmdir "$app/jisime@tknr" "$app" ;;
  start|stop|restart|status)
    display_id || fail 'XRDP 内の端末で実行してください'
    case "$1" in
      start|restart) owned || fail 'XRDP API ソケットがありません'; ctl "$1" "$service" ;;
      stop) ctl stop "$service" ;;
      status)
        if owned; then echo "$socket OK"; else echo "$socket unavailable"; fi
        ctl show "$service" -p LoadState -p ActiveState -p SubState -p MainPID -p NRestarts -p Result ;;
    esac ;;
  *) fail 'bash ime-service.sh install|status|start|stop|restart|uninstall' ;;
esac
