# codex/share-hub-pwa 実装記録

## メタ情報

| 項目 | 内容 |
|------|------|
| ブランチ | `codex/share-hub-pwa` |
| 日時 | 2026-02-12 16:33 |
| PRD | `N/A`（ユーザー指示により未作成） |
| Todo | `N/A`（ユーザー指示により未作成） |

---

## 実装サマリー

共有ハブ機能の追加、PWA対応、Chrome拡張の共有連携強化、Convexの共有データ周りの更新をまとめて実施した。

---

## 機能要件との対応（PRD未作成のため実装単位で整理）

### 1. 共有ハブと共有ページの追加

**実装ファイル:**
| ファイル | 変更内容 |
|---------|---------|
| `apps/web/src/app/share/page.tsx` | 共有ハブのトップ画面を追加 |
| `apps/web/src/app/share/[token]/page.tsx` | 共有トークン単位の一覧ページを追加 |
| `apps/web/src/app/share/[token]/post/[memoId]/page.tsx` | 共有投稿の詳細ページを追加 |
| `apps/web/src/components/memo-dashboard/share-modal.tsx` | 共有操作用モーダルを追加 |
| `apps/web/src/components/memo-dashboard/share-hub-feed.tsx` | 共有ハブ向けフィードを追加 |
| `apps/web/src/components/memo-dashboard/share-right-sidebar.tsx` | 共有向け右サイドバーを追加 |
| `apps/web/src/components/memo-dashboard/shared-profile-feed.tsx` | 共有プロフィール表示を追加 |
| `apps/web/src/components/memo-dashboard/shared-post-detail-feed.tsx` | 共有投稿の詳細表示を追加 |
| `apps/web/src/components/memo-dashboard/memo-feed.tsx` | 共有導線に合わせたフィード更新 |
| `apps/web/src/components/memo-dashboard/memo-detail-feed.tsx` | 共有導線に合わせた詳細更新 |
| `apps/web/src/components/memo-dashboard/memo-dashboard-layout.tsx` | レイアウトを共有導線に対応 |
| `apps/web/src/components/memo-dashboard/memo-left-sidebar.tsx` | 左サイドバーに共有導線を反映 |
| `apps/web/src/components/memo-dashboard/memo-right-sidebar.tsx` | 右サイドバーに共有導線を反映 |

**達成状況:**
- [x] 共有URLで表示できる画面を追加
- [x] 共有導線をダッシュボード画面に統合

---

### 2. PWA対応とオフライン関連の追加

**実装ファイル:**
| ファイル | 変更内容 |
|---------|---------|
| `apps/web/public/sw.js` | Service Workerを追加 |
| `apps/web/public/offline.html` | オフライン時の表示ページを追加 |
| `apps/web/src/components/pwa/sw-register.tsx` | Service Worker登録コンポーネントを追加 |
| `apps/web/src/app/layout.tsx` | PWA登録処理を組み込み |
| `apps/web/src/app/manifest.ts` | マニフェスト内容を更新 |
| `apps/web/public/favicon/site.webmanifest` | PWA情報を更新 |
| `apps/web/next.config.ts` | PWA関連の設定を追加 |
| `apps/web/package.json` | PWAで必要な依存関係を追加 |

**達成状況:**
- [x] Webアプリでオフライン時の基本挙動を追加
- [x] PWAメタ情報と登録処理を整備

---

### 3. Chrome拡張の共有連携更新

**実装ファイル:**
| ファイル | 変更内容 |
|---------|---------|
| `apps/extension/entrypoints/background.ts` | 背景処理を大幅更新し共有連携を強化 |
| `apps/extension/components/overlay-ui.tsx` | オーバーレイUIを更新 |
| `apps/extension/lib/auth.ts` | 認証ヘルパーを追加 |
| `apps/extension/lib/clerk.ts` | Clerk連携ヘルパーを追加 |
| `apps/extension/lib/convex.ts` | Convex連携ヘルパーを追加 |
| `apps/extension/lib/messages.ts` | メッセージ処理を追加 |
| `apps/extension/lib/url.ts` | URL処理を追加 |
| `apps/extension/entrypoints/content.tsx` | 旧content entrypointを削除 |
| `apps/extension/entrypoints/popup/*` | 旧popup実装を削除 |
| `apps/extension/wxt.config.ts` | 拡張設定を更新 |
| `apps/extension/package.json` | 依存関係を更新 |
| `apps/extension/public/icon/*.png` | アイコン差し替え |

**達成状況:**
- [x] 共有処理に必要な拡張側ロジックを整理
- [x] 不要なpopup/content実装を削除して構成を簡素化

---

### 4. Convexの共有データ・URL処理更新

**実装ファイル:**
| ファイル | 変更内容 |
|---------|---------|
| `packages/backend/convex/sharePresence.ts` | 共有プレゼンス処理を追加 |
| `packages/backend/convex/timelineShares.ts` | 共有タイムライン処理を追加 |
| `packages/backend/convex/lib/shareAccess.ts` | 共有アクセス判定を追加 |
| `packages/backend/convex/lib/urlMarkdown.ts` | URL→Markdown補助を追加 |
| `packages/backend/convex/urlTools.ts` | URL補助関数を追加 |
| `packages/backend/convex/schema.ts` | 共有関連スキーマを更新 |
| `packages/backend/convex/memos.ts` | メモ処理を共有対応で更新 |
| `packages/backend/convex/comments.ts` | コメント処理を共有対応で更新 |
| `packages/backend/convex/aiSlashCommands.ts` | 関連ロジックを更新 |
| `packages/backend/convex/convex.config.ts` | 設定を更新 |
| `packages/backend/convex/_generated/api.d.ts` | 型定義を再生成 |
| `packages/backend/package.json` | 依存関係を更新 |

**達成状況:**
- [x] 共有データの読み書きと表示に必要なサーバー処理を追加
- [x] URL処理まわりの基盤を追加

---

## その他の変更

| ファイル | 変更内容 |
|---------|---------|
| `apps/web/src/app/dashboard/dashboard-client.tsx` | 共有機能連携のため更新 |
| `apps/web/src/app/post/[id]/page.tsx` | 共有表示連携のため更新 |
| `apps/web/src/index.css` | 画面表示調整 |
| `apps/web/src/middleware.ts` | ルーティング制御を調整 |
| `apps/web/src/app/legal/page.tsx` | 文言・構成調整 |
| `apps/web/src/app/privacy/page.tsx` | 文言・構成調整 |
| `apps/web/src/app/terms/page.tsx` | 文言・構成調整 |
| `apps/web/src/app/sign-in/[[...sign-in]]/page.tsx` | サインイン画面の調整 |
| `apps/web/src/components/hero-section-six.tsx` | UI調整 |
| `apps/web/src/components/memo-dashboard/link-preview.tsx` | リンクプレビュー調整 |
| `apps/web/src/components/memo-dashboard/tiktok-preview.tsx` | プレビュー調整 |
| `apps/web/src/components/memo-dashboard/tweet-preview.tsx` | プレビュー調整 |
| `apps/web/src/components/memo-dashboard/youtube-preview.tsx` | プレビュー調整 |
| `apps/web/src/components/memo-dashboard/memo-mock-data.ts` | モックデータ調整 |
| `bun.lock` | 依存関係ロック更新 |
| `.agents/skills/vercel-react-best-practices/**` | スキル定義ファイル追加 |
| `.claude/skills/vercel-react-best-practices/**` | スキル定義ファイル追加 |

---

## 関連ルール

なし

---

## コミット情報

**コミットメッセージ:**
```text
feat: add share hub flow with pwa and extension updates

- add share hub pages, share modal, and shared feed components
- add service worker and offline support for web PWA flow
- update Convex share/timeline/url logic and regenerate API types
- refactor extension background/overlay flow and remove popup entrypoint

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
```

**コミットハッシュ:** `9dd908b1ac847e87053c55ce41b17c2e56e161fe`

---

## 追記: 2026-02-12 16:47 修正コミット

## 実装サマリー

共有ページの認証漏れと拡張の過剰権限を修正し、共有投稿ページの型安全性を改善した。

## 実装ファイル

| ファイル | 変更内容 |
|---------|---------|
| `apps/extension/wxt.config.ts` | `host_permissions` を `x.com` / `twitter.com` / `mobile.twitter.com` の3パターンに限定 |
| `apps/web/src/middleware.ts` | `createRouteMatcher` の `/share` を `/share(.*)` に変更してサブルートも保護 |
| `apps/web/src/app/share/[token]/post/[memoId]/page.tsx` | `(api as any)` を除去し、型付き `api` 呼び出しに置換 |

## コミット情報（追記分）

**コミットメッセージ:**
```text
fix: tighten share route guard and host permission scope

- limit extension host permissions to X/Twitter domains only
- protect /share subroutes by switching matcher to /share(.*)
- remove any casts in shared post detail Convex hook calls

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
```

**コミットハッシュ:** `PENDING`
