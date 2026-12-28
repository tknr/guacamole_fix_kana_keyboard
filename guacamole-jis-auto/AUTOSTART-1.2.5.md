# v1.2.5 — Fcitx5 送信プロセスの自動起動

Ubuntu 24.04 / GNOME 46 / X11 の XRDP ユーザー用。v1.2.4-r1 の手動送信と jisime チャネル設定が動作する環境が前提。JAR は引き続き 1.2。GNOME 拡張の IBus 送信版とは併用しない。XRDP、sesman、Tomcat、guacd の再起動は不要。

## 導入

XRDP 内の端末で以前の --run を Ctrl+C で停止する。旧版は新しいロックを認識しない。以降はリポジトリの guacamole-jis-auto から一般ユーザーで実行。

```bash
sha256sum -c SHA256SUMS
/usr/bin/python3 -I test-service.py
bash ime-service.sh install
bash ime-service.sh status
```

既存の同名ファイルがある場合は上書きしない。標準の ~/.config と ~/.local/share を使用。送信本体を ~/.local/share/guac-jisime/ にコピーし、~/.config/systemd/user/jisime@.service と ~/.config/autostart/guac-jisime.desktop を配置する。インストールした時点で現在の DISPLAY を開始し、次回から GNOME 自動起動で本人所有の XRDP API ソケットを確認して起動する。更新時は uninstall 後に install。Git の変更だけでは導入済みコピーは変わらない。

## 仕組みと制限

- :10.0 なら jisime@10.service。親は DISPLAY 別ロックを取り、同一 DISPLAY の --run と重複させない。--probe は同時利用可。Fcitx5 の DISPLAY が別なら従来どおり不明を送る。複数の GNOME 同時ログインを可能にするものではない。
- API ソケット消失時は待機。再作成時は送信子プロセスを作り直す。同一ソケットの書き込み失敗には従来の再オープン処理を使う。異常終了は5秒後に再起動し、60秒間に6回の起動上限を設ける。明示的な stop は自動復帰しない。GNOME graphical-session.target の停止時は連動停止。
- 自動起動の対象はこのユーザーの XRDP セッション。信頼できる接続でのみ導入する。ブラウザで自動切替を OFF にしても送信自体は続く。停止には stop を使う。送信内容はモードのみ。
- ログイン時のソケット待ちは最大30秒。GNOME の自動起動が無効、ユーザーサービスで DISPLAY 未設定、起動が遅い場合は手動 start で切り分ける。サービスが running でも待機中の場合があり、通信成功はブラウザで確認する。

## 実機で確認した動作（2026-12-28）

Guacamole だけの切断では再接続後も同じ親子プロセスが動作し、GNOME 再ログインでは新しい親子プロセスが自動起動した。同じ DISPLAY での追加起動は拒否された。親プロセスの異常終了後は systemd が5秒後に再起動し、Firefox の自動切替と実入力も復帰した。[検証記録と未実施項目](../docs/DEVELOPMENT_STATUS.md)

## 導入後の確認手順

1. status で LoadState=loaded、ActiveState=active、SubState=running、MainPID が非ゼロ、ソケット OK。Firefox で window.GuacJIS?.status() の auto と hook が true、英数 A/false → かな K/true → 英数 A/false。~、を、へ、ーろを確認。
2. 手動 --run を追加せず、Guacamole だけ切断して同じセッションに再接続。上記の切替が復帰するか確認。状態が ? のままなら status を確認する。
3. 作業を保存し GNOME からログアウト後、再ログイン。何も起動せず status とブラウザの切替を再確認。サービス再起動で代用しない。
4. かな状態で bash ime-service.sh stop。約3秒後に ? と手動値（通常 false）。bash ime-service.sh start 後に K/true を確認。

## 管理と復旧

```bash
bash ime-service.sh status
bash ime-service.sh restart
n=${DISPLAY#:}; n=${n%%.*}
journalctl --user -u "jisime@$n.service" -n 15 --no-pager
```

起動上限に達した場合は旧プロセスや導入状態を確認し、原因を解消後に systemctl --user reset-failed "jisime@$n.service" を実行して start する。

一時停止は bash ime-service.sh stop。次回の GNOME ログインでは再度起動する。恒久的に手動運用へ戻す場合は以下を実行。uninstall はこのユーザーの全 DISPLAY の jisime サービスを停止し、導入物を検証後に削除する。手編集済みなら中止する。

```bash
bash ime-service.sh uninstall
/usr/bin/python3 -I fcitx5-ime.py --run
```
