# 電子スタンプラリー（汎用版）

スマホで遊べる電子スタンプラリーです。コードを書かずに、設定画面から自分の催し用に作れます。

- 参加者画面：`index.html`
- 設定画面：`admin.html`（スポット・合言葉・Googleフォーム・係員PIN・配色を編集 → `config.json` を保存、QRポスターを印刷）
- 設定ファイル：`config.json`（いまはサンプル）

使い方は **[docs/管理者の手引き.md](docs/管理者の手引き.md)** を見てください。

## しくみ
- 各スポットのQRコードは `公開URL#トークン`。合言葉の入力でもスタンプが押せます。
- スタンプの記録は参加者のブラウザ（localStorage）にだけ保存します。
- 合言葉・トークン・係員PINは、既定で `config.json` の中では見えにくくして（ハッシュ化して）公開します。

## GitHub Pages で公開する
Settings → Pages → Build and deployment で「Deploy from a branch」、Branch を `main` / `/ (root)` にして Save。

## 使っているもの
- jsQR 1.4.0（Apache-2.0, cozmo）：QRコードの読み取り（index.html 内）
- BudouX 0.10.3（Apache-2.0, Google）：日本語の改行位置（index.html 内）
- qrcode-generator 1.4.4（MIT, Kazuhiko Arase）：QRコードの作成（vendor/qrcode.js）
