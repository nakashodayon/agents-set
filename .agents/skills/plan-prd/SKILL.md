---
name: plan-prd
description: 新機能実装の計画立案スキル。ユーザーとの対話でideation（スコープ・成功基準の明確化）を行い、researcherエージェントで技術調査を実施し、PRD/todoを作成してgitブランチを作成。「新機能を作りたい」「機能を追加したい」「plan」「計画を立てて」「実装計画」「PRDを作成」時に使用。
---

# Plan - 新機能実装計画スキル

## Overview

新機能の実装前に、ユーザーとの対話を通じてアイデアを具体化し、技術調査を行い、実装計画（PRD/todo）を作成するスキル。

## Directory Structure

```
.agents/
├── research/
│   └── [機能名]/           # リサーチドキュメント（researcherが作成）
│       ├── research-[YYYYMMDD].md
│       └── ...
└── plans/
    └── docs/
        └── [機能名]/       # PRD・Todoドキュメント
            ├── prd.md
            └── todo.md
```

## Workflow

以下のチェックリストで進捗を追跡：

```
計画立案進捗：
- [ ] Phase 1: Ideation（アイデア具体化）
- [ ] Phase 2: Questions（不明点の解消）
- [ ] Phase 3: Deep Research（技術調査）
- [ ] Phase 4: Create PRDs/Todo（ドキュメント作成）
- [ ] Phase 5: Review PRDs（レビュー・検証）
- [ ] Phase 6: Create Git Branch（ブランチ作成）
```

---

## Phase 1: Ideation（アイデア具体化）

### Step 0: コードベース調査（Explore）

ユーザーに質問する**前に**、Exploreサブエージェントを使用して関連するファイル・フォルダを調査する。これにより、より具体的で的確な質問ができるようになる。

```
Task(
  subagent_type: "Explore",
  prompt: "[機能名]の実装に関連する既存のファイル・フォルダを調査してください。

  調査観点:
  1. 類似機能の既存実装があるか
  2. 関連するコンポーネント・モジュールの場所
  3. 使用されているパターン・アーキテクチャ
  4. 拡張・修正が必要そうなファイル

  探索範囲:
  - apps/web/src/components/ - UIコンポーネント
  - apps/web/src/app/ - ページ・ルート
  - packages/api/src/routers/ - APIエンドポイント
  - packages/db/src/schema/ - DBスキーマ
  - その他関連しそうなディレクトリ"
)
```

#### 調査結果の活用

Exploreの結果から以下を把握：
- **既存の類似機能**: 参考にできる実装パターン
- **影響範囲**: 新機能で変更が必要なファイル
- **依存関係**: 関連するモジュール・サービス
- **命名規則**: 既存コードで使用されている命名パターン

この情報を基に、ユーザーへの質問をより具体的にする。

---

### Step 1: ユーザーに確認する質問（AskUserQuestion toolを使用）

1. **機能の目的**
   - 「この機能で何を実現したいですか？」
   - 「どんな問題を解決しますか？」
   - 「ユーザーにとっての価値は何ですか？」

2. **スコープの明確化**
   - 「この機能の範囲はどこまでですか？」
   - 「含めないことは何ですか？（スコープ外）」
   - 「MVPとして最低限必要な機能は何ですか？」

3. **成功基準の定義**
   - 「この機能が成功したと言えるのはどういう状態ですか？」
   - 「具体的な完了条件は何ですか？」

4. **既存実装に関する確認**（Step 0の調査結果を基に）
   - 「[既存の類似機能]を参考に実装する方針で良いですか？」
   - 「[影響を受けるファイル]の変更が必要ですが、問題ありませんか？」

---

### Step 2: 出力形式

Ideation結果を以下の形式でまとめる：

```markdown
## Ideation Summary

### 機能概要
[機能の簡潔な説明]

### 解決する問題
[ユーザーの課題・ペインポイント]

### 既存コードベースの調査結果
**参考になる既存実装:**
- [ファイルパス]: [どう参考になるか]

**影響を受けるファイル:**
- [ファイルパス]: [変更内容]

**使用するパターン:**
- [既存コードで使用されているパターン・アーキテクチャ]

### スコープ
**含める:**
- [機能1]
- [機能2]

**含めない:**
- [スコープ外1]
- [スコープ外2]

### 成功基準
- [ ] [具体的な完了条件1]
- [ ] [具体的な完了条件2]
```

---

## Phase 2: Questions（不明点の解消）

### 追加で確認すべき事項

1. **技術的な制約**
   - 「使用する技術スタックに制約はありますか？」
   - 「既存のコードベースとの統合方法に希望はありますか？」

2. **参考資料**
   - 「参考にしたいライブラリやリポジトリはありますか？」（DeepWiki MCPで調査可能）
   - 「参考にしたいデザインやUIはありますか？」

3. **優先度・期限**
   - 「この機能の優先度は？」
   - 「依存関係のある他の機能はありますか？」

---

## Phase 3: Deep Research（技術調査）

### researcherエージェントの起動

Taskツールを使用してresearcherエージェントを起動：

```
Task(
  subagent_type: "researcher",
  prompt: "[調査内容の詳細なプロンプト]"
)
```

### researcherへのプロンプト構成

```markdown
# 調査依頼

## 調査目的
[機能の概要と調査の目的]

## 調査対象
- ライブラリ: [調査が必要なライブラリ名]
- GitHubリポジトリ: [参考リポジトリ - DeepWiki MCPで調査]

## プロジェクト技術スタック（CLAUDE.md参照）
- Next.js 16.1.1（React 19）
- tRPC 11.7.2
- Drizzle ORM 0.45.1
- Better Auth 1.4.9
- Tailwind CSS 4.1.10
- TypeScript 5

## 調査観点
1. 公式ドキュメントからのベストプラクティス
2. 既存プロジェクトとの統合方法
3. 注意点・制約事項
4. 具体的な実装パターン

## 出力先
.agents/research/[機能名]/research-[YYYYMMDD].md
```

### DeepWiki MCPの使用条件

ユーザーが特定のGitHubリポジトリを参考にしたい場合：
- `mcp__deepwiki__read_wiki_structure` - リポジトリのドキュメント構造を取得
- `mcp__deepwiki__read_wiki_contents` - ドキュメント内容を取得
- `mcp__deepwiki__ask_question` - リポジトリについて質問

### Context7 MCPの使用

ライブラリのドキュメント調査：
- `mcp__context7__resolve-library-id` - ライブラリIDを解決
- `mcp__context7__query-docs` - ドキュメントを取得

---

## Phase 4: Create PRDs/Todo（ドキュメント作成）

### ドキュメントの作成場所

```
.agents/plans/docs/[機能名]/
├── prd.md           # 製品要件ドキュメント
└── todo.md          # 実装タスクリスト
```

### 手順

1. `.agents/plans/docs/[機能名]/`フォルダを作成
2. PRDテンプレートを使用して`prd.md`を作成
3. Todoテンプレートを使用して`todo.md`を作成
4. リサーチ結果（`.agents/research/[機能名]/`）を参照して内容を充実させる

### PRDテンプレート

[templates/prd-template.md](templates/prd-template.md)を使用

### Todoテンプレート

[templates/todo-template.md](templates/todo-template.md)を使用

---

## Phase 5: Review PRDs（レビュー・検証）

### 自動検証

PRD/Todoを作成後、以下の検証を実施：

#### 5.1 researcherエージェントで再検証

作成したPRDの技術的な正確性を確認：

```
Task(
  subagent_type: "researcher",
  prompt: "作成したPRD (.agents/plans/docs/[機能名]/prd.md) の技術設計を検証してください。
  Context7 MCPで最新のドキュメントを確認し、誤情報や非推奨のAPIがないか確認してください。"
)
```

#### 5.2 プロジェクトルールとの整合性チェック

`.agents/rules/`のルールを参照し、PRDがルールに準拠しているか確認：

| チェック項目 | 参照ルール |
|-------------|-----------|
| 外部API呼び出しにタイムアウト設定 | `external-api/fetch-timeout-required.md` |
| URLパースのエラーハンドリング | `url-handling/safe-url-parsing.md` |
| SSRF対策 | `security/ssrf-prevention.md` |
| React stateの同期 | `react/sync-state-with-props.md` |
| 型定義の一致 | `typescript/sync-type-unions.md` |

#### 5.3 検証結果の報告

検証結果を以下の形式でまとめる：

```markdown
## PRD検証結果

### 技術的正確性
- [OK/NG] APIの使用方法が最新ドキュメントと一致
- [OK/NG] 非推奨のAPIを使用していない
- [OK/NG] バージョン互換性に問題なし

### プロジェクトルール準拠
- [OK/NG] 外部API呼び出しにタイムアウト設定を含む
- [OK/NG] セキュリティ対策が適切
- [OK/NG] エラーハンドリングパターンが一貫

### 修正が必要な点
- [修正点があれば記載]
```

### ユーザーレビュー

検証完了後、ユーザーに最終確認を求める：

1. **スコープの妥当性**
   - 「このスコープで問題ありませんか？」
   - 「追加・削除したい項目はありますか？」

2. **タスクの粒度**
   - 「タスクの粒度は適切ですか？」
   - 「不足しているタスクはありますか？」

3. **技術的アプローチ**
   - 「提案した技術的アプローチに問題はありませんか？」

### 修正対応

フィードバックに基づいてPRD/Todoを更新

---

## Phase 6: Create Git Branch（ブランチ作成）

### 前提条件

- Phase 5でユーザーから承認を得ていること
- PRD/Todoが完成していること

### ブランチ命名規則

詳細は[references/branch-naming.md](references/branch-naming.md)を参照

基本形式：
```
[type]/[機能名]-[簡潔な説明]
```

### ブランチ作成手順

1. 最新のmainブランチから作成

```bash
git checkout main
git pull origin main
git checkout -b feat/[機能名]
```

2. ユーザーに確認してからブランチを作成

**注意**: `git push`はユーザーに任せる（CLAUDE.mdのマストルール参照）

---

## Next Step: executeスキルへ

planスキル完了後、実装を開始する場合は**executeスキル**を使用：

```
/execute
```

executeスキルでは：
- 作成したPRD/todoを読み込み
- todo.mdのタスクを昇順で実行
- 開発ログを記録
- エラー発生時はreflectスキルを促す

---

## Constraints

- 各フェーズでユーザーの確認を必ず取ること
- 技術調査はresearcherエージェントに委譲すること
- CLAUDE.mdの技術スタックを必ず考慮すること
- PRD/Todoは日本語で作成すること
- ブランチ作成前にユーザーの承認を得ること
- Phase 5でresearcherとrulesを使って必ず検証すること

## References

- PRDテンプレート: [templates/prd-template.md](templates/prd-template.md)
- Todoテンプレート: [templates/todo-template.md](templates/todo-template.md)
- ブランチ命名規則: [references/branch-naming.md](references/branch-naming.md)
- executeスキル: [../execute/SKILL.md](../execute/SKILL.md)
