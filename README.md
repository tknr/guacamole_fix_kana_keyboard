# guacamole_fix_kana_keyboard

Apache Guacamole 経由で日本語 JIS キーボードのかな入力を使うときに、Backspace の左にある「ー」と右 Shift の左にある「ろ」を区別できるようにします。

検証環境の Firefox では、どちらのキーも Shift なしで押すと同じ文字を返し、Guacamole は両方を同じ値（keysym 92）で送信していました。ブラウザ側で物理キーを識別し、接続先に合わせたキーマップで変換します。

| 物理キー | ブラウザの `code` | 修正後の keysym | スキャンコード |
|---|---|---:|---|
| ー | `IntlYen` | 165（yen） | `0x7D` |
| ろ | `IntlRo` | 92（backslash） | `0x73` |

## 導入手順

**接続先に合わせた設定とブラウザ側の変換を組み合わせて使います。** RDP と VNC の片方だけを使う場合は、該当する行の手順だけを実施してください。

| 接続方式 | 接続先の設定 | 詳細 |
|---|---|---|
| RDP → xrdp | guacd 用の RDP プラグインをビルドし、対象接続の `server-layout` を `ja-jp-kana` に変更 | [RDP の導入・復旧](guacamole-jis-kana/README_ja.md) |
| VNC → QEMU | QEMU ホストに `ja-kana` を追加し、仮想マシンの VNC の `keymap` に指定して完全停止後に起動 | [VNC の導入・復旧](guacamole-jis-kana/README_ja.md) |

1. [手動テストと接続先の設定](guacamole-jis-kana/README_ja.md)に従い、`jis.js` でキーの送信値と接続先のかな入力を確認します。手順中の作業ディレクトリと仮想マシン名は環境に合わせて読み替えてください。
2. [自動適用拡張の導入・解除](guacamole-jis-auto/README_ja.md)に従い、Tomcat 側に `jis-kana-auto-1.0.jar` を導入します。Guacamole の WAR は変更しません。
3. Firefox でページを再読み込みし、対象の接続を開きます。**Ctrl + Alt + Shift** でメニューを開き、**JISかな入力（ー／ろ）** を接続ごとに有効にします。以降、手動版の `jis.js` は実行しません。

guacd や Tomcat を再起動すると接続が切れます。作業前に SSH など別の管理経路を確保してください。

## 動作確認

Guacamole Web アプリ 1.6.0、Tomcat 9、Ubuntu 24.04 amd64 の guacd 1.3.0（`1.3.0-1.3ubuntu1`）、Firefox の組み合わせで確認しました。

| 接続先 | 修正前の症状 | 修正後 |
|---|---|---|
| xrdp / Ubuntu 24.04 GNOME | 「ろ」が「ー」になる | 「ー」は X11 keycode 133、「ろ」は 211 |
| QEMU / Windows 11（日本語 106/109 キー） | 標準の `ja` では「ー」が「ろ」になる | 「ー」と「ろ」を区別し、Shift 付きの記号も入力可能 |

両環境で再接続後に手動スクリプトなしで、かな配列の全4段と以下の例文が一致しました。各フォルダの README にある「未検証」はパッケージ作成時点の記録です。

```text
ろーろーろー
ろっくんろーる
すーぱーまーけっと
```

## 更新・復旧時の注意

- **guacd・RDP プラグイン** — systemd の設定で guacd 内に修正版をマウントしています。更新前に [RDP 復旧手順](guacamole-jis-kana/README_ja.md)で解除してください。現行のビルドスクリプトは `libguac-client-rdp0t64` の `1.3.0-1.3ubuntu1` 専用です。別バージョンでは対応を確認してから再ビルドしてください。
- **Guacamole Web アプリ** — 更新時は拡張の互換性と接続メニューの表示を確認してください。
- **Firefox** — 設定はブラウザのサイトデータに保存されます。サイトデータの削除後や別のプロファイルでは、対象の接続ごとに再度有効にしてください。

