# DEVELOPMENT_STATUS.md

最終更新: 2026-12-28

## v1.2.5 — XRDP で主要機能の実機検証完了

2026-12-28、main の `d8dd59a` に対応する構成で確認。Ubuntu 24.04、GNOME 46 / X11、Fcitx5 5.1.7 + Mozc（かな配列）、Guacamole Web 1.6.0、guacd 1.3.0、Firefox を使用した。送信側は v1.2.5、ブラウザ拡張は v1.2。

### 実機結果

| 試験 | 結果 |
|---|---|
| 導入・自動送信 | SHA256 全件一致。`jisime@10.service` が active / running になり、手動送信なしで英数 → かな → 英数に連動した。 |
| Guacamole の切断・再接続 | 同じ `:10.0` に復帰。親子の PID は両方とも変わらず、`NRestarts=0`。再接続後も切替を確認した。 |
| GNOME ログアウト・再ログイン | 再ログイン時に新しい親子プロセスが各1個起動。`NRestarts=0` で切替が復帰した。 |
| 同一 DISPLAY の二重起動防止 | 手動の `--run` は「この DISPLAY では既に送信中です」と表示して終了。既存の親子 PID と再起動回数は不変。 |
| 親プロセスの異常終了 | SIGKILL 後、systemd が5秒後にサービスを再起動。`NRestarts` は 0 → 1。新しい親子プロセスは各1個で重複なし。 |
| 復旧後の通信・実入力 | `auto=true`、`hook=true` を維持し、`mode/shift` は `A/false → K/true → A/false`。実入力は `~をへーろ~` と一致した。 |

5秒はサービス終了から再起動までのログ上の時間。最初の文字入力が可能になるまでの時間は未計測。[導入・管理・復旧手順](../guacamole-jis-auto/AUTOSTART-1.2.5.md)

### 自動テストと残る確認範囲

- 実機で `test-service.py` 5件に合格。疑似 systemctl と模擬ソケットを使うテストを含む。開発時には Fcitx5 判定、送信処理、ユニットと自動起動ファイルの構文も検証した。
- 今回の再接続は既存セッションへの復帰。API ソケット消失・再作成の処理は模擬試験のみ。OS 再起動後の自動起動と Windows 11 VNC 回帰は今回未実施。

---

以下は各版の開発時点の記録。現行の確認状況は上記を参照。

## v1.2.4-r1（終了処理）

- v1.2.4 実機で Fcitx5 → XRDP → Firefox の A/K/A 切替、英数・かな8項目、送信停止後の mode=? / shift=false を確認。停止直前は英数のため K からの直接復帰は未確認。
- Ctrl+C で子プロセスの読み取り待ちに届く KeyboardInterrupt を処理。既存の finally でチャネルを閉じる。模擬 API で割り込み時の解放、通常エラーの伝播を確認。実機で送信停止時の `K/true → ?/false` と再開時の `K/true` を確認。Ctrl+C 時の端末出力は未確認。JAR・設定変更なし。

## v1.2.4 試験版（Fcitx5）

- v1.2.3 実機で match=gnome を確認。menu-0-checked-0 のまま。元の IconName は v1.2.3 では確認できない。
- アイコン表記差と日英の選択項目名に対応。模擬 D-Bus と SHA256 を検証。実機は --probe で raw、nodes、toggles、labels と mode の対応を確認待ち。JAR・送信 API は変更なし。

## v1.2.3 試験版（Fcitx5）

- v1.2.2 実機で state=2 im=mozc ui=classicui source=no-item が継続。GNOME AppIndicator の @/ 区切りが旧処理で除外される問題を再現・修正。実機原因は未確定。
- 模擬 D-Bus による GNOME 形式、通常形式、メニュー、別 PID、空一覧の検証成功。次は --probe で match とモード変化を確認。JAR と送信 API は変更なし。

## v1.2.2 試験版

- v1.2.1 の実機では state=1 im=mozc icon=- のまま。原因未確定。通知メニューの選択状態を追加取得し、取得経路を表示。模擬 D-Bus で選択なし・重複・モード切替・通知領域なしを確認。実機は --probe で再確認待ち。

## v1.2.1 試験版（Fcitx5）

- 実機で xrdpapi_10 とライブラリ読み込み成功。Fcitx5 5.1.7 + Mozc、State 1 と mozc を観測。jisime は未設定。
- v1.2 JAR を維持し、GNOME 拡張に代わるユーザー起動の送信元を追加。モード分類と模擬 D-Bus テスト成功。一時バス起動は作業環境で禁止。実機の IconName、通信、入力は未検証。次は --probe で A → K → A を確認。

## v1.2 試験版（main 807e426 基準、実機未導入）

- [導入・復旧と実機試験](../guacamole-jis-auto/IME-1.2.md)。GNOME Shell 46 の Mozc プロパティ → libxrdpapi → jisime → 接続別の Shift 補正。初期 OFF。未受信・不明・2.5 秒無通知で手動値に戻す。
- 自動試験成功。配布 JAR と Apache 1.6.0 の単体 Keyboard.js を使った合成イベント、接続分離、切断、押下途中の変更、模擬 InputMode と送信 API、構文・ハッシュ検査、仮ディレクトリでの 1.1 → 1.2 → 1.1 復旧。単体版は node test.cjs /path/to/Keyboard.js で専用 SHA256 を検証。WAR / all.min.js の従来ハッシュ検査も維持。
- 未検証。実機 WAR、Ubuntu 同梱 Mozc のプロパティ、GNOME 拡張起動、静的チャネル疎通、Firefox のフック、切替遅延、VNC 回帰。次は英数→ひらがな→英数で mode と実入力を照合する。
- 以下は v1.1 までの履歴。

## 2026-12-24 の状態

- リポジトリ: https://github.com/tknr/guacamole_fix_kana_keyboard
- 基準ブランチ: main（文書追加前の取得時点: b9201d80dc35fc70df9c60c2b0f5a11be828388d）
- 現行の自動適用拡張: v1.1（jis-kana-auto-1.1.jar）。v1.0 も復旧用にリポジトリに存在。
- v1.2 は未着手。今回の Shift + ^ の問題は v1.1 の設定変更で解決し、実装やサーバー設定は未変更。

## 確認済み機能

| 機能・項目 | 確認状況 |
|---|---|
| ー と ろ の区別（RDP / Ubuntu） | 既存 README の実機確認済み。xev keycode 133 / 211 |
| ー と ろ の区別（VNC / Windows 11） | 既存 README の実機確認済み |
| かな配列4段・例文の一致（RDP / VNC） | 既存 README に確認記録あり（v1.1 の全機能を今回再検証したわけではない） |
| v1.1 の自動適用・設定状態取得 | 今回の実機ログで version: 1.1、enabled: true、shift: false を確認 |
| v1.1 の xrdp かな Shift補正 | ON 時の Shift + ^ → ^、Shift + 0 → ~ を Firefox ログで確認 |
| Shift + ^ → ~（英数・Shift補正 OFF） | Firefox および XRDP の xev で実機確認済み |
| 合成イベントテスト | 既存 test-results.txt に成功記録あり。今回再実行していない |

## 2026-12-24: Shift + ^ で ~ が入力されない問題（解決済み）

### 原因

v1.1 の「xrdp かな Shift補正」が有効だと、接続元の正常な Firefox イベントが意図的に変換される。ブラウザ標準、XRDP / XKB の ^ / ~ の割り当て自体は今回の直接原因ではなかった。

| 操作・観測 | Shift補正 ON | Shift補正 OFF |
|---|---|---|
| Firefox Shift + ^ の key / code / keyCode | ^ / Equal / 10160 | ~ / Equal / 160 |
| Firefox Shift + 0 | ~ / Digit0 / 10048 | 標準は 0 / Digit0 / 48（about:blank で確認） |
| xev の Shift + ^ | Shift が途中で解除、state 0x0、keycode 21、keysym 0x5e | state 0x1、keycode 21、keysym 0x7e、Shift を保持 |

### 対処と最終確認

Guacamole サイドメニュー（Ctrl + Alt + Shift）で「JISかな入力（ー／ろ）」を ON のまま保持し、「xrdp かな Shift補正」のみ OFF にした。

確認済みの状態:

```text
window.GuacJIS?.status()
{ version: "1.1", enabled: true, shift: false, lastYen: "未検出" }

xev:
state 0x1, keycode 21 (keysym 0x7e, asciitilde)
XLookupString gives 1 bytes: (7e) "~"
```

キー押下・解放順序は Shift press → ~ press → ~ release → Shift release。XKeysymToKeycode が 19 を返す表示は keycode 19 にも asciitilde があるためであり、実際のイベントは 21。今回は XRDP 設定変更、guacd 再ビルド、拡張の再導入を行っていない。

## 未解決・未検証事項

- v1.1 はリモート IME 状態を検出できず、英数入力とかな入力に応じた Shift 補正の手動切替が必要。
- 今回の OFF 設定後のかな入力（特に「を」「へ」）や、Shift + 0 の XRDP 実入力は未再確認。以前の問題が再発する可能性がある。
- 今回は VNC の回帰テスト、長押し・同時押し、接続切替時のキー状態を再検証していない。
- 接続先の Mozc / IBus の実際の英数・かなモードをブラウザ側へ安全に伝える方法は未設計。単純な切替キーの追跡だけでは状態のずれが起こり得る。

## v1.1 時点の計画

1. リモート IME 状態を取得して Shift 補正を自動切替できるか調査する。必要な追加構成、権限、同期、接続単位の分離も検討する。
2. 自動連動が困難な場合は手動ショートカットと補正状態の表示を検討する。既存の Guacamole ショートカットや IME キーとの競合を避ける。
3. v1.1 の ON/OFF に対する Shift + ^ / Shift + 0 の両方の回帰テストを追加し、通常のキーと Shift の解放順序も検証する。
4. RDP の英数・かな入力切替、既存の「ー／ろ」、VNC / Windows 11 での互換性を実機で検証する。
5. 仕様確定後に配布 JAR、SHA256SUMS、導入・復旧手順、確認記録を更新する。

## 更新方針

バージョン、対象ブランチ、変更点、テスト結果、実機確認、未解決事項を開発ごとに更新する。未実施の検証を成功扱いせず、実機ログと既存記録を区別する。
