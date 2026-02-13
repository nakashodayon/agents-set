# agent-browser 仕様書

AIエージェント向けの高速ブラウザ自動化CLIツール。Rust製ネイティブバイナリで高速動作し、Playwrightをバックエンドとして使用。

## インストール

```bash
# bunでインストール
bun install -g agent-browser
agent-browser install  # Chromiumをダウンロード

# npmでインストール
npm install -g agent-browser
agent-browser install
```

## 基本ワークフロー（AI向け推奨）

```bash
# 1. ページを開く
agent-browser open http://localhost:3001

# 2. スクリーンショットを撮る
agent-browser screenshot .agents/design/screenshots/page-name.png

# 3. フルページスクリーンショット
agent-browser screenshot --full .agents/design/screenshots/page-name-full.png

# 4. ブラウザを閉じる
agent-browser close
```

## コアコマンド一覧

### ナビゲーション

| コマンド | 説明 | 例 |
|---------|------|-----|
| `open <url>` | URLを開く | `agent-browser open https://example.com` |
| `back` | 戻る | `agent-browser back` |
| `forward` | 進む | `agent-browser forward` |
| `reload` | リロード | `agent-browser reload` |
| `close` | ブラウザを閉じる | `agent-browser close` |

### 要素操作

| コマンド | 説明 | 例 |
|---------|------|-----|
| `click <sel>` | クリック | `agent-browser click @e1` |
| `dblclick <sel>` | ダブルクリック | `agent-browser dblclick @e2` |
| `type <sel> <text>` | テキスト入力 | `agent-browser type @e3 "hello"` |
| `fill <sel> <text>` | クリアして入力 | `agent-browser fill @e3 "new text"` |
| `press <key>` | キー押下 | `agent-browser press Enter` |
| `hover <sel>` | ホバー | `agent-browser hover @e1` |
| `focus <sel>` | フォーカス | `agent-browser focus @e1` |
| `check <sel>` | チェックボックスON | `agent-browser check @e1` |
| `uncheck <sel>` | チェックボックスOFF | `agent-browser uncheck @e1` |
| `select <sel> <val>` | ドロップダウン選択 | `agent-browser select @e1 "option1"` |
| `drag <src> <dst>` | ドラッグ&ドロップ | `agent-browser drag @e1 @e2` |
| `upload <sel> <files>` | ファイルアップロード | `agent-browser upload @e1 file.png` |

### スクロール

| コマンド | 説明 | 例 |
|---------|------|-----|
| `scroll <dir> [px]` | スクロール | `agent-browser scroll down 500` |
| `scrollintoview <sel>` | 要素を表示 | `agent-browser scrollintoview @e5` |

### 待機

| コマンド | 説明 | 例 |
|---------|------|-----|
| `wait <sel\|ms>` | 要素/時間待機 | `agent-browser wait @e1` |
| `wait --text <text>` | テキスト出現待機 | `agent-browser wait --text "Welcome"` |
| `wait --url <pattern>` | URL変更待機 | `agent-browser wait --url "**/dashboard"` |
| `wait --load <state>` | ロード状態待機 | `agent-browser wait --load networkidle` |

### 情報取得

```bash
agent-browser get text @e1      # テキスト取得
agent-browser get html @e1      # HTML取得
agent-browser get value @e1     # 入力値取得
agent-browser get attr href @e1 # 属性取得
agent-browser get title         # ページタイトル
agent-browser get url           # 現在のURL
agent-browser get count .item   # 要素数
agent-browser get box @e1       # バウンディングボックス
agent-browser get styles @e1    # スタイル取得
```

### 状態確認

```bash
agent-browser is visible @e1    # 可視性
agent-browser is enabled @e1    # 有効/無効
agent-browser is checked @e1    # チェック状態
```

### スクリーンショット・PDF

```bash
agent-browser screenshot page.png        # 可視領域
agent-browser screenshot --full page.png # フルページ
agent-browser pdf output.pdf             # PDF出力
```

## Refs（参照）システム - AI最適化機能

`snapshot`コマンドでページの要素に参照番号（ref）を付与し、その番号で要素を操作できる。

```bash
# スナップショット取得（インタラクティブ要素のみ）
agent-browser snapshot -i

# 出力例:
# - button "Submit" [ref=e1]
# - input "Email" [ref=e2]
# - link "Learn more" [ref=e3]

# ref経由で操作
agent-browser click @e1
agent-browser fill @e2 "test@example.com"
```

### スナップショットオプション

| オプション | 説明 |
|-----------|------|
| `-i, --interactive` | インタラクティブ要素のみ |
| `-c, --compact` | 空の構造要素を除去 |
| `-d, --depth <n>` | ツリー深度制限 |
| `-s, --selector <sel>` | CSSセレクタでスコープ |
| `--json` | JSON形式出力 |

## セマンティックロケーター

ARIA属性を活用した自然なセレクタ指定。

```bash
agent-browser find role button click --name "Submit"
agent-browser find label "Email" fill "test@test.com"
agent-browser find placeholder "Search..." type "query"
agent-browser find text "Learn more" click
agent-browser find testid "submit-btn" click
```

## セッション管理

複数の独立したブラウザインスタンスを並行実行可能。

```bash
# 別々のセッションで操作
agent-browser --session agent1 open site-a.com
agent-browser --session agent2 open site-b.com

# セッション一覧
agent-browser session list

# 現在のセッション確認
agent-browser session
```

各セッションは独立したクッキー・ストレージを保持。

## 認証対応

HTTPヘッダーでトークン認証を設定し、ログイン画面をスキップ可能。

```bash
agent-browser open api.example.com --headers '{"Authorization": "Bearer token"}'
```

## タブ管理

```bash
agent-browser tab new           # 新しいタブ
agent-browser tab list          # タブ一覧
agent-browser tab 2             # タブ切り替え
agent-browser tab close         # タブを閉じる
```

## ネットワーク操作

```bash
# リクエスト傍受
agent-browser network route "**/api/*" --abort
agent-browser network route "**/data" --body '{"mock": true}'

# リクエスト履歴
agent-browser network requests
agent-browser network requests --filter "**/api/*"
```

## ストレージ操作

```bash
# Cookie
agent-browser cookies get
agent-browser cookies set name=value
agent-browser cookies clear

# LocalStorage / SessionStorage
agent-browser storage local get key
agent-browser storage local set key value
agent-browser storage session clear
```

## デバッグ機能

```bash
# コンソールログ
agent-browser console
agent-browser console --clear

# エラー確認
agent-browser errors
agent-browser errors --clear

# 要素ハイライト
agent-browser highlight @e1

# トレース記録
agent-browser trace start
agent-browser trace stop trace.zip

# 動画記録
agent-browser record start video.webm
agent-browser record stop
```

## グローバルオプション

| オプション | 説明 |
|-----------|------|
| `--session <name>` | セッション名指定 |
| `--headers <json>` | HTTPヘッダ設定 |
| `--executable-path <path>` | カスタムブラウザ |
| `--json` | JSON形式出力 |
| `--full, -f` | フルページスクリーンショット |
| `--headed` | ブラウザウィンドウ表示（デバッグ用） |
| `--cdp <port>` | Chrome DevTools Protocol接続 |
| `--debug` | デバッグ出力 |

## 環境変数

| 変数 | 説明 |
|------|------|
| `AGENT_BROWSER_SESSION` | デフォルトセッション名 |
| `AGENT_BROWSER_EXECUTABLE_PATH` | カスタムブラウザパス |
| `AGENT_BROWSER_STREAM_PORT` | WebSocketストリーミングポート |

## web-designerスキルでの使用例

### 基本的なスクリーンショット撮影

```bash
# ページを開いてスクリーンショット
agent-browser open http://localhost:3001
agent-browser screenshot .agents/design/screenshots/landing.png

# フルページ
agent-browser screenshot --full .agents/design/screenshots/landing-full.png

# 終了
agent-browser close
```

### 特定のページのスクリーンショット

```bash
# ダッシュボード
agent-browser open http://localhost:3001/dashboard
agent-browser screenshot .agents/design/screenshots/dashboard.png
agent-browser close

# 認証画面
agent-browser open http://localhost:3001/login
agent-browser screenshot .agents/design/screenshots/auth-login.png
agent-browser close
```

### インタラクション後のスクリーンショット

```bash
# ページを開く
agent-browser open http://localhost:3001

# 要素を確認
agent-browser snapshot -i

# ボタンをクリック
agent-browser click @e1

# 状態変化後のスクリーンショット
agent-browser screenshot .agents/design/screenshots/after-click.png

agent-browser close
```

### ホバー状態のキャプチャ

```bash
agent-browser open http://localhost:3001
agent-browser snapshot -i
agent-browser hover @e1
agent-browser screenshot .agents/design/screenshots/button-hover.png
agent-browser close
```

## Playwrightとの比較

| 機能 | Playwright | agent-browser |
|------|------------|---------------|
| スクリーンショット | `npx playwright screenshot <url> <path>` | `agent-browser screenshot <path>` |
| フルページ | `--full-page` | `--full` |
| セットアップ | `npx playwright install chromium` | `agent-browser install` |
| セッション管理 | なし（都度起動） | `--session`でセッション維持 |
| AI向け最適化 | なし | `snapshot`でref付与 |
| 要素操作 | スクリプト必要 | CLIで直接操作 |

## トラブルシューティング

### ブラウザが起動しない

```bash
# Chromiumを再インストール
agent-browser install
```

### セッションがリセットされる

```bash
# 明示的にセッション名を指定
agent-browser --session main open http://localhost:3001
agent-browser --session main screenshot page.png
```

### 要素が見つからない

```bash
# スナップショットで要素を確認
agent-browser snapshot

# 特定のセレクタでスコープ
agent-browser snapshot -s ".main-content"

# 待機してから操作
agent-browser wait @e1
agent-browser click @e1
```
