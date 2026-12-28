# Guacamole JISかな入力 — v1.2.5

XRDP 接続先の Fcitx5 + Mozc に合わせ、Firefox 側の Shift 補正を自動で切り替えます。v1.2.5 は送信プロセスの起動管理を更新した版で、`window.GuacJIS?.status()` の `version` は引き続き `"1.2"` です。

## Fcitx5 での導入と確認

1. [Fcitx5 用手順](FCITX5-1.2.1.md)で入力モードの判定、静的チャネル `jisime`、JAR v1.2 と手動送信を確認します。IBus 用 GNOME 拡張は併用しません。
2. [自動起動と再接続](AUTOSTART-1.2.5.md)に従って手動送信を停止し、XRDP 内でユーザーサービスを導入します。導入済みなら再インストールは不要です。
3. 対象の RDP 接続で Ctrl+Alt+Shift を押し、「JISかな入力（ー／ろ）」と「xrdp Mozc 自動切替」を ON、「xrdp かな Shift補正」を OFF にします。最後の設定は受信できないときの手動値です。

英数 → ひらがな → 英数で `mode/shift` が `A/false → K/true → A/false` に変われば連動しています。実機ではサービスの異常終了後も自動で復帰し、`~をへーろ~` を入力できました。[試験結果と未検証事項](../docs/DEVELOPMENT_STATUS.md)

## 旧版 v1.1 の導入・復旧

以下は v1.0 と v1.1 の切替専用です。v1.2.5 の管理には `ime-service.sh` を使います。

Guacamole Web 1.6.0 用です。旧版の「ー／ろ」設定は引き継ぎ、Shift 補正は初期状態ではオフです。接続元 IME はオフにします。前のコンソールスクリプトは併用せず、ページを再読み込みして解除してください。

## 旧版からの切替

SSH など別の管理経路を使います。Tomcat の再起動は他の利用者とアプリにも影響します。展開先で次を実行します。

```bash
sudo bash switch.sh install && sudo systemctl restart tomcat9
```

/etc/guacamole/extensions/jis-kana-auto-1.0.jar を /var/backups/guacamole-jis-auto/ に退避します。1.0 と 1.1 を同時に配置しないでください。guacd、QEMU、WAR は変更しません。

Firefox で Ctrl+Shift+R で再読込し単独接続します。Ctrl+Alt+Shift でサイドメニューを開き、Ubuntu の接続では「JISかな入力（ー／ろ）」と「xrdp かな Shift補正」の両方をオンにします。Windows では前者だけをオンにします。設定はサイトデータに接続ごとに保存されます。

**Shift補正は接続先のIME状態を検出できません。** オンの間は Shift+0 を ~、Shift+^ を ^ として送ります。英数で ~ を入力するときなどは Shift 補正だけオフにします。

## 確認

1. Shift なしで Backspace 左と右 Shift 左を交互に押し「ーろーろ」を確認。
2. Shift を押しながら数字段「ぬふぁぅぇぉゃゅょをほへー」を確認。
3. Shift を離し、もう一度「ーろーろ」を確認。
4. Firefox のコンソールで window.GuacJIS?.status() を実行。lastYen は Shift なしの IntlYen の直近の処理状態だけをメモリ上に保持します。実際の送信結果は WS で 3.key を絞り込み、165 と 92 を確認します。xev の期待値は順に 133 と 211 です。

## 戻す場合

```bash
sudo bash switch.sh restore && sudo systemctl restart tomcat9
```

Firefox で再読み込みします。旧版は Shift 補正設定を参照しません。

## テスト範囲

node test.cjs /path/to/guacamole-1.6.0.war で合成イベントを再生できます。元の WAR から取り出した all.min.js も指定可能です。再現テストは Node.js 上で DOM とストレージを模擬しています。この節は v1.1 配布時点の記録です。症状が続く場合、ステータスと該当キーだけの送信値を確認してください。
