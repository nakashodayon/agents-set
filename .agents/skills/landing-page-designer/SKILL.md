---
name: landing-page-designer
description: Build high-converting marketing landing pages using pre-built section blocks. Use when creating landing pages, marketing sites, hero sections, feature showcases, pricing pages, testimonial sections, FAQ sections, CTA sections, or composing marketing page layouts. Triggers on tasks like "build a landing page", "create marketing page", "design hero section", "add pricing section", "build features section", "improve landing page", "compose marketing page", or any marketing/landing page development.
---

# Landing Page Designer

Build distinctive, high-converting marketing landing pages by composing pre-built section blocks.

## Core Approach

This project has **64+ pre-built marketing blocks** in `apps/web/src/components/marketing/`. Prefer composing from existing blocks over building from scratch. Customize copy, colors, and layout within blocks.

## Design Thinking (Before Building)

1. **Goal**: What conversion action? (signup, purchase, demo request)
2. **Audience**: Who visits this page? What objections do they have?
3. **Tone**: Match brand personality:
   - Luxury-refined / Playful-friendly
   - Editorial-magazine / Brutalist-raw
   - Technical-precise / Warm-approachable
4. **Differentiation**: What visual element makes this page unforgettable?

## Avoid Generic AI Aesthetics

NEVER:
- Purple gradients on white backgrounds
- Predictable symmetric layouts
- Generic stock-photo-style illustrations
- Cookie-cutter section ordering

INSTEAD:
- Bold, cohesive color palette with sharp accents
- Unexpected layouts: asymmetry, overlap, grid-breaking
- Real product screenshots and mockups
- Atmosphere: noise textures, geometric patterns, masked images

---

## Technical Stack

- Tailwind CSS defaults (no custom values unless existing)
- `motion/react` for JavaScript animation (when explicitly requested)
- `tw-animate-css` for entrance/micro-animations
- `cn` utility (`clsx` + `tailwind-merge`) for class logic
- `@container` queries for responsive section layouts

---

## Section Composition (Recommended Order)

```
1. Hero           → First impression + primary CTA
2. Logo Cloud     → Trust signals
3. Features       → Core value pillars (3-4)
4. Content        → Deeper explanation with visuals
5. Stats          → Quantified impact
6. Integrations   → Ecosystem compatibility
7. Testimonials   → Social proof
8. Pricing        → Clear tiers
9. FAQ            → Objection handling
10. CTA           → Final conversion push
```

Not every page needs all sections. Minimum viable: Hero → Features → CTA.

---

## Block Usage

### Import Pattern
```tsx
import HeroSection from "@/components/marketing/hero/hero-section-1"
import Features from "@/components/marketing/features/features-1"
import Pricing from "@/components/marketing/pricing/pricing-1"
```

### Customization Priority
1. **Copy first** - Change headlines, descriptions, CTAs
2. **Data** - Update feature lists, pricing tiers, testimonials
3. **Colors** - Adjust accent colors and backgrounds
4. **Layout** - Modify grid columns, spacing, alignment
5. **New blocks** - Only build new if no existing block fits

### Section Patterns
- Section wrapper: `<section className="bg-background @container py-24">`
- Content container: `<div className="mx-auto max-w-2xl px-6">`
- Wide container: `<div className="mx-auto max-w-5xl px-6">`
- Headings: `font-serif text-4xl font-medium` + `text-balance`
- Body: `text-muted-foreground` + `text-balance`

---

## Conversion Rules

- CTA above the fold (always)
- Single primary CTA per section
- Actionable CTA copy: "Start free trial" not "Submit"
- Repeat CTA minimum 3 times: hero, mid-page, bottom
- Logo cloud immediately after hero
- Testimonials near pricing section
- FAQ section addresses top 5 objections

---

## Animation Rules

- NEVER add animation unless explicitly requested
- If requested, use entrance animations with staggered reveals
- CSS-only when possible; `motion/react` for complex orchestration
- MUST animate only `transform` and `opacity`
- NEVER exceed `200ms` for interaction feedback
- MUST respect `prefers-reduced-motion`

---

## Typography

- Hero headline: `font-serif text-4xl sm:text-5xl font-medium`
- Section heading: `font-serif text-4xl font-medium`
- All headings: `text-balance`
- All body text: `text-pretty`
- Stat numbers: `font-serif text-4xl font-medium`
- MUST use `tabular-nums` for pricing and stats
- Max Semi-Bold (600) for UI; Bold (700) for headlines only

---

## Layout

- MUST use a fixed `z-index` scale (no arbitrary `z-*`)
- Section padding: `py-24` consistent
- Alternate section backgrounds: `bg-background` and `bg-muted/50`
- Content max-width: `max-w-2xl` for reading, `max-w-5xl` for wide
- Z-pattern reading flow for hero sections
- NEVER use `h-screen`, use `h-dvh`

---

## Color & Theme

- CSS variables for consistency
- CTA button = highest contrast element on page
- Highlighted pricing tier: distinct background + `ring-primary`
- Reduce visual noise around CTA (generous negative space)
- NEVER use purple/multicolor gradients
- NEVER use glow effects as primary affordances

---

## Performance

- Lazy load sections below the fold
- `loading="lazy"` on non-hero images
- Prioritize hero image loading
- NEVER use `useEffect` for render logic
- NEVER animate large `blur()` or `backdrop-filter` surfaces

---

## Core Principles

1. **Compose from blocks** - Use existing `marketing/` components first
2. **Use coss/ui components** - `apps/web/src/components/ui/` primitives
3. **Images over gradients** - Real images create emotional connection
4. **Use Hugeicons** - `@hugeicons/react` for consistent iconography
5. **Design system first** - Check tokens before building
6. **Type check after** - Always run `cd apps/web && bunx tsc --noEmit`

---

## When to Read References

**ALWAYS read first (every task):**
- `.agents/design/design-system.md` - Typography, colors, spacing tokens
- If it doesn't exist, create from `references/design-system-template.md`

**Then read based on task:**

| Building this? | Read these references |
|----------------|----------------------|
| Choosing blocks / browsing variants | `references/block-catalog.md` |
| Hero sections, page layout | `references/landing-ui-tips.md` |
| CTAs, pricing, conversion flow | `references/landing-ux-tips.md` |
| Features, content, cards | `references/landing-ui-tips.md` |
| Section ordering, mobile | `references/landing-ux-tips.md` |
| Adding icons | `references/hugeicons.md` |
| Accessibility / Performance | `references/vercel-guidelines.md` |
| Full page composition | `references/landing-ui-tips.md` + `references/landing-ux-tips.md` |

---

## Workflow

### 1. Check/Create Design System (Required)
1. Read `.agents/design/design-system.md`
2. If missing: read `references/design-system-template.md` → create it

### 2. Design Thinking
Identify goal, audience, tone, differentiator.

### 3. Read Block Catalog
Read `references/block-catalog.md` to browse available blocks.

### 4. Select & Compose Sections
Pick blocks for each section. Read relevant reference files.

### 5. Customize Blocks
Update copy, data, colors, layout within selected blocks.

### 6. Build New Blocks (Only If Needed)
Follow existing block patterns. Place in correct `marketing/` subfolder.

### 7. Type Check (Required)
```bash
cd apps/web && bunx tsc --noEmit
```

### 8. Visual Verification (Required)
Take screenshots with browser to verify actual UI output.

---

## Component Library (coss/ui)

| Category | Components |
|----------|------------|
| **Layout** | Card, Separator, Frame |
| **Forms** | Button, Input, Textarea, Select |
| **Feedback** | Alert, Dialog, Toast, Spinner, Skeleton |
| **Navigation** | Tabs, Menu, Pagination, Breadcrumb |
| **Data Display** | Table, Avatar, Badge, Tooltip |
| **Containers** | Accordion, Collapsible, ScrollArea |

```tsx
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
```

---

## Icon Usage (Hugeicons)

```typescript
mcp__hugeicons__search_icons({ query: "home, settings, notification" })
```

```tsx
import { HugeiconsIcon } from '@hugeicons/react'
import { Notification03Icon } from '@hugeicons/core-free-icons'

<HugeiconsIcon icon={Notification03Icon} size={24} color="currentColor" strokeWidth={1.5} />
```

---

## Reference Files

- `references/block-catalog.md` - All marketing blocks with descriptions
- `references/landing-ui-tips.md` - Landing page visual design patterns
- `references/landing-ux-tips.md` - Conversion and UX best practices
- `references/design-system-template.md` - Design system template
- `references/hugeicons.md` - Icon usage guide
- `references/vercel-guidelines.md` - Accessibility, performance
- `references/agent-browser.md` - Browser automation for screenshots
