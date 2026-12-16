# Guacamole 日本語かな入力 修正試験版

対象は Web 1.6.0、Ubuntu 24.04 amd64 の libguac-client-rdp0t64 1.3.0-1.3ubuntu1、QEMU の ja、Firefox の JIS キーボード。必ずローカル端末か別の SSH 接続を確保してから作業します。WAR、Tomcat、既存の共有ライブラリ、既存の ja は書き換えません。各手順は ZIP を展開したディレクトリで実行します。

## 1. ブラウザの送信テスト（再読み込みで解除）

Guacamole で対象の単独接続を開き、接続元 IME をオフにします。Firefox の開発者ツールで jis.js を確認してから、コンソールで内容を一度だけ実行します。代わりに bookmarklet.txt の1行をブックマークの URL に登録し、対象の接続画面でクリックできます。ブラウザの設定や CSP によりブックマークが無効な場合があります。URL の #/client/ 以降が変わると解除されます。

接続先は空のテキストエディタなどで試します。ネットワーク → WS → websocket-tunnel → 応答で 3.key のみを表示します。入力内容が分かるため検証時はパスワードを入力せず、通信全体を共有しないでください。

|物理キー|押下|解放|RDP 変更後の xev|
|---|---|---|---|
|ー|3.key,3.165,1.1;|3.key,3.165,1.0;|133|
|ろ|3.key,2.92,1.1;|3.key,2.92,1.0;|211|
|Shift＋ー|124|124|133 bar|
|Shift＋ろ|95|95|211 underscore|

Shift 自身の 65505 は別に出ます。受信側の準備前は「ー」が入力されない場合があります。まず送信値だけ確認し、キーを離してページ再読み込みで元に戻します。値が違うときはここで中止します。通常の Ctrl、Alt、Meta、Shift や IME 変換中の押下は対象外です。タブ内のローカル入力にも作用し得るのでテスト中はリモート画面だけで使います。ブラウザを開き直すたびに有効化が必要です。

## 2. RDP（xrdp Ubuntu GNOME）

ソースリポジトリ deb-src が必要です。Ubuntu の deb822 設定なら対象の Ubuntu リポジトリの Types に deb-src を追加して sudo apt update します。依存パッケージの追加内容を確認してください。ビルドは一般ユーザーで行います。

```bash
src=$(dpkg-query -W -f='${source:Package}' libguac-client-rdp0t64)
sudo apt install build-essential dpkg-dev
sudo apt-get build-dep "$src=1.3.0-1.3ubuntu1"
bash build-rdp.sh
```

同じ版が取得できない場合や生成チェックで停止した場合はインストールしません。再試行する場合は build を別名に退避します。ビルド成果物の .deb はインストールしません。systemd の起動時に guacd 内だけで RDP プラグインを差し替えます。全ユーザーの RDP プラグインがこのビルドになり、元の ja-jp-qwerty も選べます。パッケージ更新前に必ず解除してください。guacd が systemd 管理でない場合は使用できません。

```bash
sudo bash install.sh rdp
# 全 Guacamole 接続が切断されるので、利用者がいないときに別の端末から実行
sudo systemctl restart guacd
sudo systemctl status guacd --no-pager
sudo nsenter -t "$(systemctl show -p MainPID --value guacd)" -m -- grep -aFo ja-jp-kana /usr/lib/x86_64-linux-gnu/libguac-client-rdp.so.0.0.0
```

最後に ja-jp-kana が表示されたことを確認。表示されなければ復旧手順へ。user-mapping.xml は認証情報を含むためバックアップは root 専用の場所へ保存します。

```bash
sudo install -m 600 /etc/guacamole/user-mapping.xml "/root/user-mapping.xml.$(date +%Y%m%d-%H%M%S)"
sudoedit /etc/guacamole/user-mapping.xml
```

対象 RDP 接続だけの server-layout を次に変更します。既存の接続を複製して別名で試す方法もあります。

```xml
<param name="server-layout">ja-jp-kana</param>
```

再ログインして新規接続し、手順1を再度有効にします。xev -event keyboard で表を確認してから、接続先でかな入力を試します。期待値と異なる場合は sudo journalctl -u guacd -n 40 でレイアウトとプラグインのエラーを確認します。

### RDP 復旧

対象レイアウトを ja-jp-qwerty に戻し、ブラウザを再読み込みします。別端末で次を実行します。

```bash
sudo bash uninstall.sh rdp
sudo systemctl restart guacd
```

復旧確認後、画面の案内に従い /opt/guac-jis-kana 内の試験用ファイルを削除します。ビルド依存パッケージと apt のソース設定は自動削除しません。

## 3. VNC（QEMU win11、独立して実施可能）

QEMU ホスト上で実行。既存の ja の backslash 0x7d だけを U00A5 0x7d に置換した ja-kana を新規作成します。既存ファイルは上書きしません。Guacamole の VNC 接続で server-layout の変更は不要です。

```bash
sudo bash install.sh qemu
sudo virsh dumpxml win11 --inactive > "win11-before-kana-$(date +%Y%m%d-%H%M%S).xml"
sudo virsh edit win11
```

VNC の graphics の keymap='ja' だけを keymap='ja-kana' に変更。SPICE、127.0.0.1、15900 は維持します。Windows で作業を保存し完全シャットダウンしてから、sudo virsh list --all で停止を確認して sudo virsh start win11。Guacamole から再接続して手順1を有効にします。ゲストでかな入力を確認してください。他の VNC クライアントにもこの VM の変更が影響します。

### VNC 復旧

起動できない場合も sudo virsh edit win11 で keymap='ja' に戻します。停止状態から起動し、他の VM も ja-kana を使っていないことを確認して sudo bash uninstall.sh qemu を実行。ページを再読み込みします。

## 検証範囲

添付 WAR の SHA-256 は b41ceb1e2df010b54db563e0b00edb8d5fe9f073c6168462e4c978df0fc6e716 です。WAR は同梱していません。Node.js 20 以降と unzip があれば node replay.cjs /path/to/guacamole-1.6.0.war で all.min.js の Keyboard に合成イベントを渡し、修正前後と解除後を再現できます。負数は解放です。Guacamole Server 1.3.0 の generate.pl で新規レイアウトの4組を確認し、QEMU 8.2.0 の ja の差分も確認しました。実際の Firefox、Ubuntu パッケージのビルド、サービスへの適用、VM の起動、長押しや同時押しは未検証です。

参照先
- https://github.com/apache/guacamole-server/tree/1.3.0/src/protocols/rdp/keymaps
- https://github.com/qemu/qemu/blob/v8.2.0/ui/keymaps.c
- https://github.com/qemu/qemu/blob/v8.2.0/pc-bios/keymaps/ja
