---
name: commit
description: plan/executeスキルで実装した変更をコミットするスキル。PRD/todoと変更ファイルを紐付けたcommit.mdを作成し、ビルド確認後に単一コミットを実行。「コミットして」「commit」「変更をコミット」「コミット作成」「実装完了」時に使用。
---

# Commit - 実装記録・コミットスキル

## Overview

plan/executeスキルで実装した変更を、PRD/todoと紐付けた実装記録（commit.md）として残し、ビルド確認後にコミットするスキル。

**前提条件**: PRD/todoが`.agents/plans/docs/[機能名]/`に存在すること

## Directory Structure

```
.agents/
├── plans/
│   └── docs/
│       └── [機能名]/
│           ├── prd.md          # 参照するPRD
│           └── todo.md         # 参照するタスクリスト
└── commits/
    └── [branch-name]/
        └── commit.md           # 実装記録（本スキルで作成）
```

## Workflow

以下のチェックリストで進捗を追跡：

```
コミット進捗：
- [ ] Phase 1: PRD/todo・変更ファイルの読み込み
- [ ] Phase 2: ビルド確認
- [ ] Phase 3: Convex deploy実行
- [ ] Phase 4: commit.mdの作成
- [ ] Phase 5: コミット実行
- [ ] Phase 6: プッシュ案内
```

---

## Phase 1: PRD/todo・変更ファイルの読み込み

### Step 1: ブランチ名の取得

```bash
git branch --show-current
```

ブランチ名から機能名を推測する（例: `feat/desktop-app` → `desktop-app`）。

### Step 2: PRD/todoの確認

`.agents/plans/docs/[機能名]/`にPRD/todoが存在するか確認：

```bash
ls .agents/plans/docs/
```

**PRD/todoが存在しない場合:**

```markdown
## エラー: PRD/todoが見つかりません

コミット前にPRD/todoを作成する必要があります。

以下のコマンドでplanスキルを実行してください：
`/plan`

または、PRDの場所を指定してください：
`.agents/plans/docs/[機能名]/`
```

スキル終了。

### Step 3: PRD/todoの読み込み

PRD/todoを読み込み、機能要件を把握する：

1. `prd.md` - 機能要件（4.2 機能詳細）
2. `todo.md` - タスク一覧

### Step 4: 変更ファイルの取得

```bash
git status --porcelain
git diff --name-only HEAD
```

### Step 5: 各ファイルの変更内容の確認

**Exploreエージェントを使用**して、変更ファイルの内容を確認：

```
Task(
  subagent_type: "Explore",
  prompt: "以下の変更ファイルを確認し、各ファイルが何を実装しているか説明してください。

  変更ファイル:
  [変更ファイル一覧]

  PRDの機能要件:
  [PRD 4.2の機能詳細をここに貼る]

  出力形式:
  各ファイルについて:
  - ファイルパス
  - 対応するPRD機能要件（4.2.1, 4.2.2など）
  - 変更内容の要約"
)
```

---

## Phase 2: ビルド確認

### Step 1: ビルド実行

```bash
bun run build
```

### Step 2: 結果確認

- **成功**: Phase 3へ進む
- **失敗**: ユーザーに報告し、スキル終了

```markdown
## ビルドエラー

以下のエラーが発生しました：

```
[エラーメッセージ]
```

エラーを修正してから再度 `/commit` を実行してください。
```

---

## Phase 3: Convex deploy実行（必須）

### Step 1: Convex deploy実行

```bash
cd packages/backend
bunx convex deploy
```

### Step 2: 結果確認

- **成功**: Phase 4へ進む
- **失敗**: ユーザーに報告し、スキル終了

```markdown
## Convex deployエラー

以下のエラーが発生しました：

```
[エラーメッセージ]
```

エラーを修正してから再度 `/commit` を実行してください。
```

---

## Phase 4: commit.mdの作成

### Step 1: フォルダ作成

```bash
mkdir -p .agents/commits/[branch-name]
```

※ブランチ名の`/`は`-`に変換（例: `feat/desktop-app` → `feat-desktop-app`）

### Step 2: commit.mdの作成

以下のテンプレートで作成：

```markdown
# [ブランチ名] 実装記録

## メタ情報

| 項目 | 内容 |
|------|------|
| ブランチ | `[ブランチ名]` |
| 日時 | YYYY-MM-DD HH:MM |
| PRD | `.agents/plans/docs/[機能名]/prd.md` |
| Todo | `.agents/plans/docs/[機能名]/todo.md` |

---

## 実装サマリー

[1-2文で今回の実装の概要を記載]

---

## PRD機能要件との対応

### 4.2.1 [機能名1]

**PRD要件:**
> [PRDからの引用]

**実装ファイル:**
| ファイル | 変更内容 |
|---------|---------|
| `path/to/file.ts` | [変更の説明] |
| `path/to/file2.tsx` | [変更の説明] |

**受け入れ条件の達成状況:**
- [x] [条件1]
- [x] [条件2]

---

### 4.2.2 [機能名2]

**PRD要件:**
> [PRDからの引用]

**実装ファイル:**
| ファイル | 変更内容 |
|---------|---------|
| `path/to/file.ts` | [変更の説明] |

**受け入れ条件の達成状況:**
- [x] [条件1]
- [x] [条件2]

---

## その他の変更

PRDに直接対応しない変更（設定ファイル、依存関係など）：

| ファイル | 変更内容 |
|---------|---------|
| `package.json` | [変更の説明] |
| `tsconfig.json` | [変更の説明] |

---

## 関連ルール

このブランチで作成/参照したルール：

| ルール | カテゴリ | 説明 |
|--------|---------|------|
| [ルール名](../../rules/category/rule.md) | [カテゴリ] | [概要] |

※ルールが作成されていない場合は「なし」と記載

---

## コミット情報

**コミットメッセージ:**
```
[type]: [タイトル]

[本文（変更内容の詳細）]

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
```

**コミットハッシュ:** [コミット後に記載]
```

---

## Phase 5: コミット実行

### Step 1: コミットメッセージの生成

Conventional Commits形式で生成：

| Type | 用途 |
|------|------|
| `feat` | 新機能 |
| `fix` | バグ修正 |
| `refactor` | リファクタリング |
| `chore` | 雑務（依存関係更新など） |
| `docs` | ドキュメント |
| `perf` | パフォーマンス改善 |
| `test` | テスト |

**メッセージ構成:**
- タイトル: 最も重要な変更を50文字以内で
- 本文: PRDの機能要件に対応した変更を箇条書きで

### Step 2: コミット実行

```bash
git add -A
git commit -m "$(cat <<'EOF'
[type]: [タイトル]

- [変更内容1]
- [変更内容2]
- [変更内容3]

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

### Step 3: コミットハッシュの取得・commit.md更新

```bash
git log -1 --format="%H"
```

commit.mdの「コミットハッシュ」を更新。

---

## Phase 6: プッシュ案内

### 完了報告

```markdown
## コミットが完了しました

### 概要
- **ブランチ**: `[ブランチ名]`
- **コミット**: `[ハッシュ短縮版]`
- **実装記録**: `.agents/commits/[branch-name]/commit.md`

### PRD機能要件の達成状況
- [x] 4.2.1 [機能名1]
- [x] 4.2.2 [機能名2]

### 次のステップ

プッシュする場合は以下を実行してください：
```bash
git push -u origin [ブランチ名]
```

PRを作成する場合：
```bash
gh pr create --title "[タイトル]" --body "[本文]"
```
```

---

## Constraints

- **PRD/todoが必須**: 存在しない場合はplanスキルを案内してスキル終了
- **ビルド成功が必須**: ビルド失敗時は絶対にコミットしない
- **Convex deployが必須**: コミット前に毎回 `cd packages/backend && bunx convex deploy` を実行し、失敗時はコミットしない
- **単一コミット**: 全ての変更を1つのコミットにまとめる
- **commit.mdを含める**: commit.md自体もコミットに含める
- **git pushはユーザーに任せる**: CLAUDE.mdのマストルール
- **機能要件との紐付け**: 各変更ファイルがPRDのどの機能要件を実装しているか明記

## References

- commit.mdテンプレート: [templates/commit-md-template.md](templates/commit-md-template.md)
- planスキル: [../plan/SKILL.md](../plan/SKILL.md)
- executeスキル: [../execute/SKILL.md](../execute/SKILL.md)
- PRDテンプレート: [../plan/templates/prd-template.md](../plan/templates/prd-template.md)
- Todoテンプレート: [../plan/templates/todo-template.md](../plan/templates/todo-template.md)
