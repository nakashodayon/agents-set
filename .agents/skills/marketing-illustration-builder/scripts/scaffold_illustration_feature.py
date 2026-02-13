#!/usr/bin/env python3
"""Scaffold a marketing feature section with original illustration cards."""

from __future__ import annotations

import argparse
import re
from pathlib import Path


def validate_component_name(name: str) -> str:
    if not re.fullmatch(r"[A-Z][A-Za-z0-9]*", name):
        raise argparse.ArgumentTypeError("Component名はPascalCaseで指定してください（例: FeaturesCustom）")
    return name


def render_template(component_name: str) -> str:
    return f"""import {{ Card }} from '@/components/ui/card'
import {{ Shield }} from 'lucide-react'

export default function {component_name}() {{
    return (
        <section className="bg-muted/50 @container py-24">
            <div className="mx-auto max-w-2xl px-6">
                <div>
                    <h2 className="text-balance font-serif text-4xl font-medium">価値が伝わる図解を、最小構成で</h2>
                    <p className="text-muted-foreground mt-4 text-balance text-pretty">既存のトーンを守りつつ、コピーではないオリジナルの図形でメッセージを伝えます。</p>
                </div>
                <div className="@xl:grid-cols-2 mt-12 grid gap-3 *:p-6">
                    <Card
                        variant="mixed"
                        className="row-span-2 grid grid-rows-subgrid">
                        <div className="space-y-2">
                            <h3 className="font-medium">接続をすぐ見せる</h3>
                            <p className="text-muted-foreground text-sm text-pretty">線とノードで、連携の流れを短く伝えます。</p>
                        </div>
                        <ConnectedNodesVisual />
                    </Card>
                    <Card
                        variant="mixed"
                        className="row-span-2 grid grid-rows-subgrid overflow-hidden">
                        <div className="space-y-2">
                            <h3 className="font-medium">更新の巡回を示す</h3>
                            <p className="text-muted-foreground text-sm text-pretty">円弧レイヤーで、反映の速さを表現します。</p>
                        </div>
                        <ArcPulseVisual />
                    </Card>
                    <Card
                        variant="mixed"
                        className="row-span-2 grid grid-rows-subgrid overflow-hidden">
                        <div className="space-y-2">
                            <h3 className="font-medium">進行の安定を見せる</h3>
                            <p className="text-muted-foreground text-sm text-pretty">縦バーのリズムで、手順のぶれにくさを示します。</p>
                        </div>
                        <ProgressBarsVisual />
                    </Card>
                    <Card
                        variant="mixed"
                        className="row-span-2 grid grid-rows-subgrid">
                        <div className="space-y-2">
                            <h3 className="font-medium">運用の安心を置く</h3>
                            <p className="text-muted-foreground text-sm text-pretty">二重レイヤーで、守りの設計を強調します。</p>
                        </div>
                        <LayeredShieldVisual />
                    </Card>
                </div>
            </div>
        </section>
    )
}}

function ConnectedNodesVisual() {{
    return (
        <div
            aria-hidden
            className="flex h-44 flex-col justify-between pt-8">
            <div className="relative flex h-10 items-center gap-12 px-6">
                <div className="bg-border absolute inset-0 my-auto h-px"></div>
                <Node />
                <Node />
            </div>
            <div className="relative flex h-10 items-center justify-between gap-12 pl-16 pr-6">
                <div className="bg-border absolute inset-0 my-auto h-px"></div>
                <Node />
                <Node />
            </div>
            <div className="relative flex h-10 items-center gap-20 px-8">
                <div className="bg-border absolute inset-0 my-auto h-px"></div>
                <Node />
                <Node />
            </div>
        </div>
    )
}}

function Node() {{
    return (
        <div className="bg-card ring-border relative z-10 flex size-8 items-center justify-center rounded-full ring">
            <div className="bg-foreground size-1.5 rounded-full"></div>
        </div>
    )
}}

function ArcPulseVisual() {{
    return (
        <div
            aria-hidden
            className="relative h-44 translate-y-6">
            <div className="bg-foreground/15 absolute inset-0 mx-auto w-px"></div>
            <div className="absolute -inset-x-16 top-6 aspect-square rounded-full border"></div>
            <div className="border-primary mask-l-from-50% mask-l-to-90% mask-r-from-50% mask-r-to-50% absolute -inset-x-16 top-6 aspect-square rounded-full border"></div>
            <div className="absolute -inset-x-8 top-24 aspect-square rounded-full border"></div>
            <div className="mask-r-from-50% mask-r-to-90% mask-l-from-50% mask-l-to-50% absolute -inset-x-8 top-24 aspect-square rounded-full border border-lime-500"></div>
        </div>
    )
}}

function ProgressBarsVisual() {{
    return (
        <div
            aria-hidden
            className="flex h-44 justify-between pb-6 pt-12">
            {{Array.from({{ length: 32 }}).map((_, index) => (
                <div
                    key={{index}}
                    className={{`h-full w-px ${{index % 7 === 0 ? 'bg-primary' : 'bg-foreground/15'}}`}}
                />
            ))}}
        </div>
    )
}}

function LayeredShieldVisual() {{
    return (
        <div className="pointer-events-none relative -ml-7 flex size-44 items-center justify-center pt-5">
            <Shield className="absolute inset-0 top-2.5 size-full stroke-[0.1px] opacity-15" />
            <Shield className="size-32 stroke-[0.1px]" />
        </div>
    )
}}
"""


def main() -> None:
    parser = argparse.ArgumentParser(description="Scaffold illustration feature component")
    parser.add_argument("--component", required=True, type=validate_component_name, help="作成するComponent名（PascalCase）")
    parser.add_argument("--output", required=True, help="出力先ファイルパス")
    parser.add_argument("--force", action="store_true", help="既存ファイルを上書きする")
    args = parser.parse_args()

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    if output_path.exists() and not args.force:
        raise SystemExit(f"File exists: {output_path} (上書きする場合は --force)")

    output_path.write_text(render_template(args.component), encoding="utf-8")
    print(f"Generated: {output_path}")


if __name__ == "__main__":
    main()
