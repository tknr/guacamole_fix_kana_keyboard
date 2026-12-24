# DEVELOPMENT_STATUS.md

最終更新: 2026-12-24

## 現在の状態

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

## 次の課題（v1.2 候補、優先順）

1. リモート IME 状態を取得して Shift 補正を自動切替できるか調査する。必要な追加構成、権限、同期、接続単位の分離も検討する。
2. 自動連動が困難な場合は手動ショートカットと補正状態の表示を検討する。既存の Guacamole ショートカットや IME キーとの競合を避ける。
3. v1.1 の ON/OFF に対する Shift + ^ / Shift + 0 の両方の回帰テストを追加し、通常のキーと Shift の解放順序も検証する。
4. RDP の英数・かな入力切替、既存の「ー／ろ」、VNC / Windows 11 での互換性を実機で検証する。
5. 仕様確定後に配布 JAR、SHA256SUMS、導入・復旧手順、確認記録を更新する。

## 更新方針

バージョン、対象ブランチ、変更点、テスト結果、実機確認、未解決事項を開発ごとに更新する。未実施の検証を成功扱いせず、実機ログと既存記録を区別する。
