# 引き継ぎメモ（汎用版スタンプラリー）

作成：2026-12-19（Claude）。続きは通常の Claude Code でこのリポジトリを開いて進められます。

## いまの状態
- ブランチ `generic/v2`：発表会専用だった作りを、設定ファイル＋設定画面で誰でも使える形にしたもの。
  - 土台は `fix/mobile-debug-1219-nosw`（12/18のスマホ向け修正入り・電波対策の sw.js なし）。
- `main` と公開ページ（https://tyut0815.github.io/tsukuba-stampcard/）は **未変更**。2026年コース発表会の設定は main の index.html に残っています。

## 構成
| パス | 内容 |
|---|---|
| `index.html` | 参加者画面。起動時に `config.json` を読む（読めないときは前回の設定を localStorage から使う）。`?preview=1` で設定画面の下書きを表示（記録は `storageKey + ":preview"`） |
| `admin.html` | 設定画面。編集→点検→プレビュー→ `config.json` 保存・管理用控え保存・QRポスター印刷（A4） |
| `config.json` | 公開する設定（今はサンプル）。形式 `stamp-rally/1` |
| `js/common.js` | 正規化（norm）・SHA-256・設定の点検（normalizeConfig）・照合・公開用設定の作成。両画面で共用 |
| `vendor/qrcode.js` | qrcode-generator 1.4.4（MIT）。QR作成用。読み取りは index.html 内の jsQR（Apache-2.0） |
| `docs/管理者の手引き.md` | 先生向けの使い方 |
| `tests/` | jsdom の自動テスト（`cd tests && npm install && npm test`） |

## 設計で決めたこと
- 設定は JSON（コードとして実行されない）。文字は textContent で表示し、フォームURLは https のみ。
- 合言葉・トークン・PINは既定で `h1:` + SHA-256(salt|種類|正規化した値) にして公開。平文は管理用控え（`stamp-rally-admin/1`）だけに残す。4桁PINは総当たりで分かる程度の「見えにくくする」対策。
- スポットは1〜30個。IDで記録するので、並べかえても記録は崩れない。
- 最終ミッション（Googleフォーム）は使う／使わない、先に進める／進めないを選べる。事前入力URLを貼ると参加番号欄のIDを読み取る。
- 景品ボタンは出す／出さないを選べる。係員PINでのリセットは常にある。
- 電波対策の sw.js は入れていない（来場者端末に残って当日戻しにくいため）。代わりに設定だけ localStorage にキャッシュ。

## テスト
- `tests/common.test.cjs`：SHA-256 を Node と照合、設定の点検、ハッシュ照合、QR作成→jsQRで読めるか。
- `tests/participant.test.cjs`：参加者画面の流れ（合言葉・QR・フォーム事前入力・コンプリート・景品・別タブ記録・リセット・ハッシュ設定・ミッションなし・プレビュー・設定読み込み失敗・文字のエスケープ）。
- `tests/admin.test.cjs`：設定画面（読み込み・下書き・公開用の生成・スポット編集・事前入力URL・配色の注意・プレビュー・ポスター）。
- 実機（iPhone/Android）・印刷の確認はまだ。

## 残っている判断（ゆうさん）
1. 公開のしかた：このリポジトリの main に入れるか、別の新しいリポジトリ（例：`stamp-rally`）にするか。
2. テンプレートリポジトリにするか（Settings → General → Template repository）。
3. 公開する場合の README の書き方（学校名を出すか）。
→ いずれも了承を得てから行う。

## 次にやるとよいこと（任意）
- 実機での確認：設定画面→プレビュー→ポスター印刷→QRで押せるか。
- 2026年の設定を新形式に移した `config.json` を作るか（main に残すなら不要）。
