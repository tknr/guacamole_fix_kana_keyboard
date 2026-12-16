# Guacamole 1.6.0 用 JIS かな入力自動適用 1.0

既に ja-jp-kana（RDP）、ja-kana（VNC）と手動版 jis.js で動作する環境に、ブラウザ側の自動適用だけを追加します。WAR、guacd、QEMU の変更はありません。Guacamole の拡張ディレクトリから全利用者に配信し、設定は初期状態で無効です。

## 導入

GUACAMOLE_HOME が /etc/guacamole の場合の例です。別の設定ディレクトリを使用している場合は読み替えてください。作業は SSH またはローカル端末で行い、Tomcat 再起動前に他の利用者にも知らせてください。Tomcat 上の他のアプリも一時停止します。

```bash
cd ~/Downloads/firefox/guacamole-jis-auto
sha256sum -c SHA256SUMS
sudo mkdir -p /etc/guacamole/extensions
sudo install -m 0644 jis-kana-auto-1.0.jar /etc/guacamole/extensions/
sudo systemctl restart tomcat9
```

1. Firefox で Ctrl+Shift+R で再読み込みしてログイン。旧 jis.js とブックマークレットは実行しません。
2. Ubuntu の単独接続を開き Ctrl+Alt+Shift でサイドメニューを開きます。上部の「JISかな入力（ー／ろ）」にチェックし、同じ操作で閉じます。
3. Windows 11 でも同様に一度だけ有効にします。別のブラウザやプロファイルでは再度設定が必要です。
4. 一度タブを閉じて再接続し、接続元 IME はオフ、接続先はかな入力で「ろーろーろー」を確認します。英数で Shift＋ー は |、Shift＋ろ は _ を確認します。

設定は同じブラウザの localStorage にアプリのパスと接続識別子ごとに保存します。同一プロファイル・同一接続IDではログインユーザーが違っても共有されます。サイトデータ削除時に消えます。入力履歴の保存や外部送信はありません。複数接続の同時表示は対象外です。

## トラブル対応

接続画面の Firefox コンソールで window.GuacJIS?.enabled() を確認。true は有効、false は無効です。チェックが見えない場合でも window.GuacJIS.enable() または window.GuacJIS.disable() が使えます。undefined の場合は GUACAMOLE_HOME、キャッシュと Tomcat ログを確認します。

```bash
sudo journalctl -u tomcat9 -n 250 --no-pager | grep -Ei 'GUACAMOLE_HOME|jiskana|JIS Kana|extension'
```

## 解除

対象接続ごとにチェックを外します。完全に削除するには次を実行しブラウザを再読み込みします。元の手動版に戻ります。

```bash
sudo rm /etc/guacamole/extensions/jis-kana-auto-1.0.jar
sudo systemctl restart tomcat9
```

## 検証

src に JAR の内容、test-results.txt にテスト結果を同梱。Node.js 20 以降と unzip があれば node test.cjs /path/to/guacamole-1.6.0.war で合成入力を再現できます。添付 WAR の all.min.js を使い、DOM とストレージを模擬。負数はキー解放。実機の Tomcat 起動、Firefox のメニュー表示、再接続は未検証です。

https://guacamole.apache.org/doc/gug/guacamole-ext.html
