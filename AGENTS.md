# AGENTS.md

## 開発開始時

- 対象リポジトリ: `tknr/guacamole_fix_kana_keyboard`。
- 最初に [動作環境・要件](docs/AI_CONTEXT.md) と [開発状況](docs/DEVELOPMENT_STATUS.md) を読む。
- 作業前にブランチ、git status、既存の差分を確認する。文書と実装が異なる場合は確認してから変更する。
- ユーザーの指示を優先し、回答・コメント・開発文書は原則日本語とする。

## 開発ルール

- 変更対象のファイルと既存テストを優先し、必要な情報が揃ったら調査を終了する。
- 既存の RDP / VNC 実装を利用し、無関係なリファクタリング、機能追加、再実装を行わない。
- 修正対象を限定する。特に「ー／ろ」の区別、既存の記号入力、通常の修飾キー操作を維持する。
- keydown / keypress / keyup、長押し、修飾キーの解放順、フォーカス喪失、接続切替を考慮する。
- 英数入力とかな入力の動作を区別する。接続先の IME 状態が分からない場合、自動判定できると仮定しない。
- 接続単位の設定と既存の保存済み設定との互換性を保つ。RDP 専用の補正を VNC に強制しない。
- JS を変更した場合は配布 JAR、マニフェスト、該当するチェックサム、導入・復旧手順も整合させる。旧版と新版を同時にロードしない。
- 既存テストを流用し、変更箇所の回帰テストを追加する。確認済み機能は影響範囲に応じて再検証する。
- 変更後は DEVELOPMENT_STATUS.md を更新し、自動テスト、実機確認、未検証事項を区別する。

## 禁止事項・安全対策

- 許可なく commit、push、ブランチ切替、実機への導入、サービス再起動、VM 停止を行わない。
- Guacamole の WAR、OS 管理下の共有ライブラリ、標準 QEMU キーマップを直接書き換えない。
- RDP プラグインは対応する Ubuntu パッケージ版を確認する。対象外の版で強行ビルド・導入しない。
- 既存の作業差分、ユーザー設定、バックアップを削除・上書きしない。
- 認証情報を含む user-mapping.xml、パスワード、入力内容、通信全体を成果物やログに含めない。
- 手動版と自動適用拡張を併用しない。再起動・VM 操作は別の SSH またはローカル管理経路を確保してから、利用者への影響を確認する。

## テスト方法

以下はリポジトリルートから実行。変更内容に応じて選ぶ。

```bash
git diff --check
node --check guacamole-jis-auto/src/jis-auto.js
bash -n guacamole-jis-auto/switch.sh
bash -n guacamole-jis-kana/build-rdp.sh
bash -n guacamole-jis-kana/install.sh
bash -n guacamole-jis-kana/uninstall.sh
(cd guacamole-jis-auto && sha256sum -c SHA256SUMS)
```

### 既存の自動テスト

Node.js 20 以降、unzip、対応する Guacamole Web 1.6.0 の WAR を用意する（WAR はリポジトリに含まれない）。

```bash
node guacamole-jis-kana/replay.cjs /path/to/guacamole-1.6.0.war
node guacamole-jis-auto/test.cjs /path/to/guacamole-1.6.0.war
```

- auto の test.cjs は src ではなく配布 JAR 内の JS をテストする。変更時は配布物を更新し、テストが新しい版を参照するようにする。
- auto の test.cjs は対応する all.min.js を直接指定してもよい。既存のハッシュ検証を維持する。
- RDP キーマップを変更した場合は build-rdp.sh 内の check.py による生成検証を実行する。手順は guacamole-jis-kana/README_ja.md を参照する。
- テストの前提ファイルがなければ未実行と記録する。既存の test-results.txt を今回の実行結果として扱わない。

### 実機確認

- Firefox（接続元 IME OFF）: `window.GuacJIS?.status()` と必要な key/ code/ keyCode/ shiftKey を確認。
- XRDP: `xev -event keyboard` で実際の keycode、keysym、Shift 状態を確認。必要な場合のみ WS の 3.key に絞って送信値を確認する。
- 英数: Shift補正 OFF で ^、~、0、=、|、_ を確認。
- かな: Shift補正 ON/OFF の差、「ー」「ろ」「を」「へ」、数字段の Shift 入力、切替後の通常入力を確認。
- VNC / Windows 11: 「ー／ろ」および Shift 付き記号の回帰を確認（xrdp かな Shift補正は OFF）。

## 成果物

- 原則として適用可能な Git 差分パッチを提供し、`git apply --check` で確認する。
- 回答は変更内容、成果物、テスト結果、未解決事項、実機確認項目に限定し、コード全文や長いログの再掲は避ける。
- 実機未検証のものを動作確認済みとしない。
