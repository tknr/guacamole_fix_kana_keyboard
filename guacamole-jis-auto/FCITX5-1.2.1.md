# v1.2.4 試験版 — Fcitx5 + Mozc（かな配列）

Ubuntu 24.04 amd64、X11、Fcitx5 5.1.7 を対象とする。ブラウザ用 JAR と送信 API は v1.2 のまま。IBus への変更や GNOME 拡張の導入は不要。送信プロセスは対象の XRDP セッションにつき 1 つだけ起動する。

## 最初に判定だけ試す

XRDP 内の端末で、リポジトリの guacamole-jis-auto に移動する。sudo は使わない。

```bash
/usr/bin/python3 -I test-fcitx5.py
/usr/bin/python3 -I fcitx5-ime.py --probe
```

端末のまま英数 → ひらがな → 英数と変更し、次にテキストエディターでも同じ切替を行う。Ctrl+C で終了。入力した文字は取得しない。--probe は XRDP に何も送らない。gi が不足なら Ubuntu の python3-gi が必要。

- A → K → A が再現すれば導入試験へ進める。K はかな、A は英数、? は不明。
- State は直近の入力コンテキストのアクティブ状態、CurrentInputMethod は名前。1 と mozc の組を英数と決めつけない。keyboard-* は A とし、mozc は同じプロセスが提供する StatusNotifierItem の IconName を優先する。GNOME の入力ソース一覧だけでは判定しない。
- icon=- は通知領域の情報を取得できていない。icon=other は未知のアイコン。表示が変化しない場合は導入を保留。アイコンが空で State が英数 1、かな 2 と安定して変わる環境のみ、--probe --engine-only で近似動作を試せる。Mozc 内部の英数・かなの区別は保証されない。既定では無効。
- DISPLAY mismatch は別の X セッション。D-Bus の所有プロセスの DISPLAY を /proc から照合し、不一致やアクセス不能なら ? を返す。環境変数の内容は保存・送信しない。
- 実機で通知が得られるかは未確認。ソースのモードとアイコンが一致しない場合やリモートアプリが Fcitx を使用しない場合は手動に戻す。100ms ごとの照会と通信に伴う遅延がある。

## 判定成功後の試験

1. [共通手順](IME-1.2.md) の SHA256 と WAR テストを実行。セクション2の手順1、2、4のみ使用する。SSH など別管理経路を確保し、利用者への影響を確認してから実行。既に v1.2 JAR 導入済みなら再導入不要。GNOME 拡張を有効にしていた場合は無効化する。
2. 再接続後、XRDP のユーザー端末で下記を実行し、端末を開いたままにする。自動起動設定は行わない。

```bash
/usr/bin/python3 -I fcitx5-ime.py --run
```

3. 共通手順のセクション2手順6で自動を有効にする。status() の version は 1.2。英数の Shift+^ が ~、かなの Shift+0 が「を」、Shift+^ が「へ」となるか確認。「ー／ろ」、Windows VNC（自動 OFF）も確認。
4. Ctrl+C で送信を停止し、約3秒で手動値に戻ることを確認。ブラウザで自動を OFF にしても端末の送信処理は継続する。完全復旧時は共通手順のセクション4で GNOME 拡張の操作を省く。

## 参考実装

- [Fcitx 5.1.7 Controller1](https://github.com/fcitx/fcitx5/blob/5.1.7/src/modules/dbus/dbusmodule.cpp)
- [State と入力メソッド](https://github.com/fcitx/fcitx5/blob/5.1.7/src/lib/fcitx/instance.cpp)
- [通知アイコン](https://github.com/fcitx/fcitx5/blob/5.1.7/src/modules/notificationitem/notificationitem.cpp)
- [Fcitx Mozc のモード別アイコン（参照ブランチ。Ubuntu 収録版と差異の可能性あり）](https://github.com/fcitx/mozc/blob/fcitx/src/unix/fcitx5/mozc_engine.cc)

## v1.2.2 の診断

--probe は変化時と5秒ごとに表示。ui は接続時の CurrentUI。source の意味は次のとおり。

- icon は Fcitx の通知アイコンから判定。
- watcher-… は通知領域の一覧取得エラー。no-item は同一プロセスの通知項目なし。この場合はメニューにもアクセスできない。
- menu-数字-checked-数字 は同じ通知項目の /MenuBar のモード候補数と選択数。既知の選択が1件だけなら採用する。menu-エラー名 は取得失敗。
- controller は Mozc 以外。入力した文字は表示しない。

英数・ひらがな・カタカナ・英数を各6秒以上保持する。状態が変わらなければ --engine-only は使わない。送信開始は判定成功後。JAR の版は引き続き 1.2。

## v1.2.3 の診断

[AppIndicator v58 の一覧](https://github.com/ubuntu/gnome-shell-extension-appindicator/blob/v58/statusNotifierWatcher.js) が返す [ID 形式](https://github.com/ubuntu/gnome-shell-extension-appindicator/blob/v58/util.js) に対応。match=gnome は @/ 区切り、path は / 区切り、name はバス名のみ。いずれも Fcitx5 と同じ PID を確認する。
no-item 時は total（一覧件数）、parsed（対応形式）、gnome（@/ 形式）、failed（所有者照会失敗）の件数だけを表示。設定変更前に --probe で英数 A → ひらがな K → カタカナ K → 英数 A を確認する。判定できない場合は自動を有効にしない。

## v1.2.4 の診断

raw は通知アイコン名（パスは除外）、icon は判定に使った正規化済みの名前。メニュー使用時は nodes が解析ノード数、toggles が選択状態付きの項目数、labels が既知のモード名の件数。mozc は候補なしの場合の Mozc 関連アイコン名。メニュー本文は表示しない。日本語・英語の既知のモード名はサブメニューの選択状態付き項目だけを使う。複数選択や情報の矛盾では不明とする。

--probe を起動し、同じ XRDP 内のテキストエディターで英数、ひらがな、カタカナ、英数をそれぞれ6秒以上保持する。切替は接続先の Mozc で行い、端末に戻る前の出力を確認する。判定が変わらなければ各モードの表示1行ずつ、同一なら1行だけでよい。--engine-only は使わない。
