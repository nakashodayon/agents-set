---
name: marketing-illustration-builder
description: マーケティング画面向けに、既存の雰囲気を保ちながらオリジナルのSVG/図形イラストを作るスキル。`apps/web/src/components/marketing` で新しい特徴カード、ヒーローの図解、既存イラストの差し替え、LPの視覚要素の刷新を行う依頼で使う。見た目を参考にしつつ、コピーではない新しい構図を短時間で作るときに使う。
---

# Marketing Illustration Builder

## 目的

`apps/web/src/components/marketing` の既存表現（線、円弧、縦バー、シールド、点マップなど）を土台にして、似たトーンの新しいイラストを素早く作る。

## 先に読む

1. `references/pattern-catalog.md`
2. `references/originality-checklist.md`

## 作業フロー

1. 依頼内容を一文で言い換える  
   例: 「連携の速さを、つながるノードの図で見せる」
2. `references/pattern-catalog.md` からベース型を1つ選ぶ
3. `references/originality-checklist.md` の「差分3点ルール」を決める
4. ひな形が必要ならスクリプトで作る  
   `python3 .agents/skills/marketing-illustration-builder/scripts/scaffold_illustration_feature.py --component FeaturesCustom --output apps/web/src/components/marketing/features/features-custom.tsx`
5. `assets/feature-illustration-template.tsx` を必要に応じて貼り替える
6. 実装後に見た目と型を確認する

## 実装ルール

- 既存ファイルを「雰囲気の参考」に使い、図形データをそのまま複製しない
- 長い `path d="..."` はコピーしない。必要なら円、線、四角、簡単な多角形で再構成する
- 1カードにつきメッセージは1つに絞る（情報を詰め込みすぎない）
- アクセント色は1色までにする（`bg-primary` / `border-primary` など）
- 装飾ブロックは `aria-hidden` を付ける
- モバイルで崩れないように `h-44` 前後で高さを固定する

## 品質チェック

1. 表現チェック  
   - 元実装と構図が同一になっていない  
   - 意味がすぐ伝わる（接続/同期/進行/保護 など）
2. 実装チェック  
   - `cd apps/web && bunx tsc --noEmit`
3. 必要なら画面確認  
   - `agent-browser` で対象ページをスクリーンショット

## 参考起点ファイル

- `apps/web/src/components/marketing/features/features-2.tsx`  
  スクリーンショットと同じ4カード構成
- `apps/web/src/components/marketing/features/features-9.tsx`  
  点マップ + グラデーション塗りの例
- `apps/web/src/components/marketing/features/features-8.tsx`  
  大きめのインラインSVG構成の例
