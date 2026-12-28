> Fcitx5 + Mozc は [v1.2.1 の手順](FCITX5-1.2.1.md) を先に参照。GNOME 拡張は使わない。

# v1.2 試験版 — Ubuntu 24.04 GNOME / XRDP の Mozc 連動

対象は Guacamole Web 1.6.0、guacd 1.3.0、Ubuntu 24.04 amd64 の xrdp / Xorg、GNOME Shell 46、IBus Mozc（かな配列）。接続元 IME は OFF。Windows VNC は自動切替 OFF のまま使う。手動版とは併用しない。

## 仕組みと制限

GNOME Shell の入力ソースと Mozc の InputMode の選択項目を読み、変更時と 750ms ごとに専用の静的チャネル jisime で 1 バイト送る。外部 HTTP サーバーや追加ポート、クリップボード、入力キーの記録は使わない。ブラウザのチェックは受信値を適用するかの設定。送信を止めるには GNOME 拡張を無効化する。チャネルを許可したセッションでは接続相手や共有参加者にモードが伝わり得る。信頼できる接続でのみ使う。

| 状態 | mode | 自動時の Shift 補正 |
|---|---|---|
| ひらがな・カタカナ・半角カタカナ | K | ON |
| XKB・直接入力・英数・全角英数 | A | OFF |
| 未対応 IME・判定不能・未受信・2.5 秒以上無通知 | ? | 以前の手動値 |

Mozc の「ローマ字入力／かな入力」設定そのものは取得しない。ローマ字入力なら自動を使わない。IBus の状態更新と通信に遅れがあり、切替直後の最初のキーに間に合わない場合がある。GNOME が古い状態を保持している場合は受信タイムアウトでは検出できない。GNOME Shell 内部 API と Guacamole の AngularJS の ManagedClient に依存する。単独接続で検証する。複数画面の同時操作は対象外。

## 1. 事前確認

XRDP 内の端末で以下を確認する。GNOME 46、ibus の mozc-jp または mozc、ソケットとライブラリが必要。Mozc を選んでから実行する。XKB のみ、Fcitx、別バージョン、ファイル不足ならここで止める。

```bash
gnome-shell --version
ibus engine
printf '%s %s\n' "$XDG_SESSION_TYPE" "$DISPLAY"
n=${DISPLAY#:}; n=${n%%.*}
ls -l "/run/xrdp/sockdir/xrdpapi_$n" /usr/lib/x86_64-linux-gnu/xrdp/libxrdpapi.so.0
python3 -I -c "import ctypes; ctypes.CDLL('/usr/lib/x86_64-linux-gnu/xrdp/libxrdpapi.so.0')"
```

リポジトリの guacamole-jis-auto ディレクトリで検証する。WAR が別の場所ならパスを合わせる。

```bash
sha256sum -c SHA256SUMS
node test-mode.mjs && python3 test-send.py
node test.cjs /usr/local/tomcat9/webapps/guacamole.war
```

## 2. 設定と導入

先に SSH 等の別管理経路を確保し、作業を保存して他の利用者への影響を確認する。接続が切れるため XRDP 内から再起動しない。サーバーが別なら各ホストで該当分だけ行う。

1. 対象の Guacamole RDP 接続だけ、変更前の値を控えて static-channels に jisime を追加する。既存値があればカンマ区切りで残す。user-mapping.xml の場合は対象接続内のパラメーターが未設定なら `<param name="static-channels">jisime</param>` を加える。認証ファイルは共有しない。
2. XRDP ホストで `sudoedit /etc/xrdp/xrdp.ini` を使い、既存の [Channels] セクションに `jisime=true` を追加する。重複は避け、元の値を控える。allow_channels が禁止されている場合は管理方針を確認する。
3. XRDP の対象ユーザーで以下を実行する。sudo は使わない。既に同名の拡張があれば上書きせず止める。

```bash
dest="$HOME/.local/share/gnome-shell/extensions/jisime@tknr"
mkdir -p "$(dirname "$dest")" && mkdir "$dest" &&
  install -m 644 jisime@tknr/{extension.js,metadata.json,mode.js,send.py} "$dest/"
```

4. XRDP デスクトップからログアウトする。別管理経路で下記を実行する。切替スクリプトは既知の v1.1 を退避し、v1.2 のみ配置する。既存の switch.sh は v1.0 と v1.1 用。WAR、guacd、QEMU に変更はない。

```bash
sudo bash switch-1.2.sh install && sudo systemctl restart tomcat9
sudo systemctl restart xrdp
```

5. Firefox で Ctrl+Shift+R 後、対象に新規接続し、XRDP 端末で以下を実行する。

```bash
gnome-extensions enable jisime@tknr
gnome-extensions info jisime@tknr
```

6. Ctrl+Alt+Shift で「JISかな入力（ー／ろ）」ON、「xrdp かな Shift補正」OFF（通信断時の値）、「xrdp Mozc 自動切替」ON。メニューを閉じる。状態は Firefox のコンソールで `window.GuacJIS?.status()` を確認する。開発者ツールにフォーカスを移すと入力先が変わる場合がある。

## 3. 実機試験と切り分け

- version 1.2、hook / enabled / auto が true。英数で mode A、shift false、Shift+^ → ~。ひらがなで K、true、Shift+0 → を、Shift+^ → へ。次に英数に戻して ~ を再確認。長押し、Shift を先に離す操作、「ーろーろ」も確認する。
- XRDP 側で `gnome-extensions disable jisime@tknr`。約3秒後に ? と手動値へ戻ることを確認し、再度 enable。再接続と Windows VNC（自動 OFF）で「ー／ろ」「|」「_」を確認する。
- hook が false なら JAR の重複とキャッシュを確認する。? が続く場合は GNOME 拡張の状態、ソケット、両サーバーのチャネル名、新規接続かを確認する。K/A が変わらなければ入力ソースと Mozc の設定を確認する。送信プロセス停止時は拡張を disable → enable する。入力内容や通信全体の採取は不要。

## 4. 復旧

すぐに手動へ戻すには自動切替を OFF にする。完全に戻すには XRDP ユーザーで `gnome-extensions disable jisime@tknr` を実行し、必要なら上記で新設したディレクトリだけを extensions の外へ退避する。Guacamole の static-channels と xrdp.ini の変更箇所だけを元に戻す。別管理経路で次を実行後、再読み込みして再接続する。

```bash
sudo bash switch-1.2.sh restore && sudo systemctl restart tomcat9
sudo systemctl restart xrdp
```

## 参照した実装

- [GNOME Shell 46 の入力ソースとプロパティ](https://github.com/GNOME/gnome-shell/blob/46.0/js/ui/status/keyboard.js)
- [Mozc の InputMode 定義](https://github.com/google/mozc/blob/master/src/unix/ibus/property_handler.cc)
- [XRDP 0.9.24 の API](https://github.com/neutrinolabs/xrdp/blob/v0.9.24/xrdpapi/xrdpapi.c)
- [Guacamole RDP static-channels](https://guacamole.apache.org/doc/1.6.0/gug/configuring-guacamole.html#rdp)
- [guacd 1.3.0 pipe](https://github.com/apache/guacamole-server/blob/1.3.0/src/protocols/rdp/channels/pipe-svc.c)
