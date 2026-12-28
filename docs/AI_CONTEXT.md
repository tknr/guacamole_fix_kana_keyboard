# AI_CONTEXT.md


実機は X11、Fcitx5 5.1.7 と fcitx5-mozc 2.28。IBus もインストール済みだが、実際は Fcitx5 を使用。v1.2.1 では [Fcitx5 用手順](../guacamole-jis-auto/FCITX5-1.2.1.md) を優先する。
更新日: 2026-12-28

## 目的

Apache Guacamole 経由で日本語 JIS 106/109 キーボードを使用し、接続先でのかな入力と英数・記号入力を正しく行う。特に Backspace 左の「ー」キー（IntlYen）と右 Shift 左の「ろ」キー（IntlRo）を区別する。

## 動作環境

| 項目 | 構成 |
|---|---|
| クライアント | Firefox、日本語 JIS 106/109 キーボード、接続元 IME OFF |
| Guacamole Web | 1.6.0、Tomcat 9（/usr/local/tomcat9）、拡張 /etc/guacamole/extensions |
| guacd | Ubuntu 24.04 amd64、1.3.0、対象 RDP パッケージ libguac-client-rdp0t64 1.3.0-1.3ubuntu1 |
| RDP 接続先 | xrdp / Ubuntu Desktop 24.04 GNOME、Xorg、XKB jp（model pc105）、Mozc |
| RDP キーマップ | server-layout: ja-jp-kana、XRDP keylayout: 0x00000411、/etc/xrdp/km-00000411.ini |
| VNC 接続先 | QEMU/KVM (virt-manager)、ドメイン win11、Windows 11 日本語106/109キーボード |
| VNC キーマップ | ja-kana、既存の SPICE と VNC（127.0.0.1:15900）を維持 |

上記は既存 README とユーザーの実機ログに基づく。構成変更後は最新の情報を確認する。

## 技術構成

- ブラウザの物理キー code を用いて keysym を補正し、Guacamole プロトコル経由で接続先へ送信する。
- RDP は guacd の RDP プラグインに ja-jp-kana を追加。systemd の起動時に guacd 内だけで修正版ライブラリをマウントし、OS 管理下のライブラリは直接置換しない。
- VNC は標準 ja とは別に QEMU の ja-kana を生成する。
- 自動適用版は Guacamole 拡張 JAR。対象接続ごとに localStorage へ設定を保存し、サイドメニューから切り替える。

| 物理キー | ブラウザ code | keysym | スキャンコード | RDP xev keycode |
|---|---|---|---|---|
| ー | IntlYen | 165 (yen) | 0x7D | 133 |
| ろ | IntlRo | 92 (backslash) | 0x73 | 211 |
| Shift + ー | IntlYen | 124 (bar) | 0x7D | 133 |
| Shift + ろ | IntlRo | 95 (underscore) | 0x73 | 211 |

## 主要ファイル

| パス | 役割 |
|---|---|
| README.md | 全体の導入と確認済み事項 |
| guacamole-jis-auto/src/jis-auto.js | 自動適用・接続ごとの設定・キー変換 |
| guacamole-jis-auto/src/guac-manifest.json | Guacamole 拡張の定義 |
| guacamole-jis-auto/jis-kana-auto-1.1.jar | 実機導入済みの基準版 |
| guacamole-jis-auto/switch.sh / SHA256SUMS | 1.0 ↔ 1.1 切替・配布物の検証 |
| guacamole-jis-auto/test.cjs | JAR の合成イベント回帰テスト |
| guacamole-jis-kana/jis.js / bookmarklet.txt | 手動送信テスト用 |
| guacamole-jis-kana/maps.py / check.py | RDP・QEMU キーマップ生成と RDP 検証 |
| guacamole-jis-kana/build-rdp.sh | 対応 Ubuntu パッケージからのビルド |
| guacamole-jis-kana/install.sh / uninstall.sh | RDP / QEMU の導入・復旧 |
| guacamole-jis-kana/replay.cjs | 手動版の合成イベント試験 |
| 各 README_ja.md / test-results.txt | 導入・復旧手順、既存テスト記録 |

## v1.1 の Shift 補正の仕様

`window.GuacJIS?.status()` は version / enabled / shift / lastYen を返す。`setShift(true/false)` でも Shift補正を切り替えられる。

| 操作 | Shift補正 OFF (標準英数イベント) | Shift補正 ON (かな用の送信値) |
|---|---|---|
| Shift + ^ (Equal) | ~ / keysym 126 | ^ / keysym 94 |
| Shift + 0 (Digit0) | 0 | ~ / keysym 126 |

ON の場合、対象イベントの keyCode は Equal が 10160、Digit0 が 10048 に置換される。これは接続先によるかな入力の「へ」「を」のために導入された処理であり、英数入力にも作用する。接続先の IME 状態は検出しない。

英数入力時は「JISかな入力（ー／ろ）」ON、「xrdp かな Shift補正」OFF。かな入力で補正が必要な場合は後者を ON。Windows VNC は後者を OFF のままとする。

## ユーザー要件

- 既存の「ー／ろ」補正および Windows 11 VNC 互換性を維持する。
- 英数時の Shift + ^ → ~、かな入力時の「を」「へ」などの両立を目指す。
- 設定切替を省力化する。v1.2 試験版では GNOME Shell 46 の Mozc 選択状態を RDP 静的チャネルで受信する。詳細は [導入手順](../guacamole-jis-auto/IME-1.2.md) を参照。
- 既存の成果物・テストを優先し、必要最小限の差分で対応する。
- 実機操作はユーザーが行える手順・復旧方法を提示し、成果物は原則パッチ形式とする。
