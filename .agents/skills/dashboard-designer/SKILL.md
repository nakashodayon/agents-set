---
name: dashboard-designer
description: Build beautiful, human-centered dashboard UI/UX following design best practices. Use when creating dashboard layouts, data display components, admin panels, settings pages, user profile pages, internal tools, or any app-level interface work. Triggers on tasks like "design a dashboard", "build admin panel", "create settings page", "improve the app UI", "design data table", or any React dashboard/app component development. NOT for marketing landing pages.
---

# Dashboard Designer

Build distinctive, production-grade dashboard and app interfaces that avoid generic "AI slop" aesthetics.

## Design Thinking (Before Coding)

Before implementing, understand context and commit to a **bold aesthetic direction**:

1. **Purpose**: What problem does this solve? Who uses it?
2. **Tone**: Pick an extreme direction:
   - Brutally minimal / Maximalist chaos
   - Retro-futuristic / Organic-natural
   - Luxury-refined / Playful-toy-like
   - Editorial-magazine / Brutalist-raw
   - Art deco-geometric / Soft-pastel
   - Industrial-utilitarian
3. **Differentiation**: What makes this UNFORGETTABLE? What's the one thing someone will remember?

**CRITICAL**: Choose a clear conceptual direction and execute with precision. Bold maximalism and refined minimalism both work - the key is intentionality, not intensity.

## Avoid Generic AI Aesthetics

NEVER use:
- Overused fonts (Inter, Roboto, Arial, system fonts)
- Cliched color schemes (purple gradients on white)
- Predictable layouts and cookie-cutter patterns
- Designs that lack context-specific character

INSTEAD:
- Choose distinctive, characterful fonts
- Commit to a cohesive, bold color palette
- Use unexpected layouts: asymmetry, overlap, diagonal flow, grid-breaking
- Add atmosphere: gradient meshes, noise textures, geometric patterns, grain overlays

---

## Technical Stack (Required)

- MUST use Tailwind CSS defaults unless custom values already exist or are explicitly requested
- MUST use `motion/react` (formerly `framer-motion`) when JavaScript animation is required
- SHOULD use `tw-animate-css` for entrance and micro-animations in Tailwind CSS
- MUST use `cn` utility (`clsx` + `tailwind-merge`) for class logic

---

## Component Rules

### Primitives
- MUST use accessible component primitives for anything with keyboard or focus behavior (`Base UI`, `React Aria`, `Radix`)
- MUST use the project's existing component primitives first
- NEVER mix primitive systems within the same interaction surface
- SHOULD prefer [`Base UI`](https://base-ui.com/react/components) for new primitives if compatible with the stack
- NEVER rebuild keyboard or focus behavior by hand unless explicitly requested

### Accessibility
- MUST add an `aria-label` to icon-only buttons
- `<button>` for actions, `<a>` for navigation
- Visible focus states required

---

## Interaction Patterns

- MUST use an `AlertDialog` for destructive or irreversible actions
- SHOULD use structural skeletons for loading states
- NEVER use `h-screen`, use `h-dvh`
- MUST respect `safe-area-inset` for fixed elements
- MUST show errors next to where the action happens
- NEVER block paste in `input` or `textarea` elements

---

## Animation Rules

### When to Animate
- NEVER add animation unless it is explicitly requested
- Focus on high-impact moments: orchestrated page load with staggered reveals
- Scroll-triggering and surprising hover states
- CSS-only when possible; Motion library for complex React animations

### Performance Constraints
- MUST animate only compositor props (`transform`, `opacity`)
- NEVER animate layout properties (`width`, `height`, `top`, `left`, `margin`, `padding`)
- SHOULD avoid animating paint properties (`background`, `color`) except for small, local UI (text, icons)
- NEVER animate large `blur()` or `backdrop-filter` surfaces
- SHOULD avoid animating large images or full-screen surfaces

### Timing & Easing
- SHOULD use `ease-out` on entrance
- NEVER exceed `200ms` for interaction feedback
- Use `animation-delay` for sequenced animations
- NEVER introduce custom easing curves unless explicitly requested

### Accessibility & Performance
- MUST pause looping animations when off-screen
- SHOULD respect `prefers-reduced-motion`
- NEVER apply `will-change` outside an active animation

---

## Typography Rules

### Aesthetic
- Choose beautiful, unique fonts - avoid generic defaults
- Pair distinctive display font with refined body font
- Unexpected, characterful choices elevate aesthetics

### Technical
- MUST use `text-balance` for headings and `text-pretty` for body/paragraphs
- MUST use `tabular-nums` for data
- SHOULD use `truncate` or `line-clamp` for dense UI
- NEVER modify `letter-spacing` (`tracking-*`) unless explicitly requested
- 1.25x type scale ratio recommended
- Reduce opacity for secondary info

---

## Layout Rules

- MUST use a fixed `z-index` scale (no arbitrary `z-*`)
- SHOULD use `size-*` for square elements instead of `w-*` + `h-*`
- Asymmetry, overlap, diagonal flow for visual interest
- Grid-breaking elements for emphasis
- Generous negative space OR controlled density
- Z-pattern for landing pages

---

## Color & Theme

- CSS variables for consistency
- Dominant colors with sharp accents > timid, evenly-distributed palettes
- Commit to a cohesive aesthetic
- SHOULD limit accent color usage to one per view
- SHOULD use existing theme or Tailwind CSS color tokens before introducing new ones

---

## Visual Details & Backgrounds

- Create atmosphere and depth, not solid colors
- Gradient meshes, noise textures, geometric patterns
- Layered transparencies, dramatic shadows, decorative borders
- NEVER use gradients unless explicitly requested
- NEVER use purple or multicolor gradients
- NEVER use glow effects as primary affordances
- SHOULD use Tailwind CSS default shadow scale unless explicitly requested
- Real images make designs more human and exciting

---

## Performance Rules

- NEVER use `useEffect` for anything that can be expressed as render logic
- NEVER animate large `blur()` or `backdrop-filter` surfaces
- NEVER apply `will-change` outside an active animation

---

## Empty States & CTAs

- MUST give empty states one clear next action
- CTAs always above the fold
- Actionable copy ("Start free trial" not "Submit")
- Single primary CTA per section

---

## Form Patterns

- Social login on top
- Self-explanatory placeholders
- Inline validation
- NEVER block paste in `input` or `textarea` elements

---

## Core Principles

1. **Use coss/ui components** - Always use existing components from `apps/web/src/components/ui/`
2. **Images over gradients** - Real images make designs more human and exciting
3. **Use Hugeicons** - Consistent iconography via `@hugeicons/react`
4. **Design system first** - Establish style, fonts, colors, radius before building
5. **Reference user images** - Always refer to images the user attaches
6. **Type check after implementation** - Always run TypeScript check before completing

---

## When to Read References

**ALWAYS read first (every task):**
- `.agents/design/design-system.md` - Typography, colors, spacing, radius tokens
- If it doesn't exist, create it from `references/design-system-template.md`

**Then read based on task:**

| Building this? | Read these references |
|----------------|----------------------|
| Cards, buttons, menus, layout | `references/ui-tips.md` |
| Auth screens, signup/login | `references/ui-tips.md` + `references/ux-tips.md` |
| Pricing pages, CTAs | `references/ux-tips.md` |
| Landing pages, hero sections | `references/ui-tips.md` + `references/ux-tips.md` |
| Adding icons | `references/hugeicons.md` |
| Forms with validation | `references/ui-tips.md` + `references/vercel-guidelines.md` |
| Accessibility / Performance | `references/vercel-guidelines.md` |
| Dark mode styling | `references/ui-tips.md` |

---

## Workflow

### 1. Check/Create Design System (Required)
1. Try to read `.agents/design/design-system.md`
2. If it doesn't exist:
   - Read `references/design-system-template.md`
   - Create `.agents/design/design-system.md` from the template
   - Customize for the project's aesthetic direction

### 2. Design Thinking
Understand purpose, choose bold aesthetic direction, identify differentiator.

### 3. Read Relevant References
Check the table above and read appropriate reference files.

### 4. Build Components
Use coss/ui components with intentional aesthetic choices.

### 5. Type Check (Required)
```bash
cd apps/web && bunx tsc --noEmit
```

### 6. Visual Verification (Required)
Take screenshots with agent-browser to verify the actual UI output.

```bash
# Open the page
agent-browser open http://localhost:3001

# Take viewport screenshot (above the fold)
agent-browser screenshot .agents/design/screenshots/page-name.png

# Take full-page screenshot
agent-browser screenshot --full .agents/design/screenshots/page-name-full.png

# Close the browser
agent-browser close
```

**Setup** (first time only):
```bash
bun install -g agent-browser
agent-browser install
```

**Screenshot naming**: Use descriptive names like `landing-hero.png`, `dashboard-overview.png`, `auth-login.png`

**Save location**: Always save to `.agents/design/screenshots/`

**Advanced usage**: See `references/agent-browser.md` for refs system, hover states, and interactions

---

## Component Library (coss/ui)

| Category | Components |
|----------|------------|
| **Layout** | Card, Sidebar, Separator, Frame |
| **Forms** | Button, Input, Textarea, Checkbox, Radio, Select, Switch, Slider, NumberField, Autocomplete, Combobox |
| **Feedback** | Alert, AlertDialog, Dialog, Sheet, Toast, Spinner, Progress, Meter, Skeleton |
| **Navigation** | Tabs, Menu, DropdownMenu, Command, Pagination, Breadcrumb |
| **Data Display** | Table, Avatar, Badge, Kbd, Tooltip, PreviewCard, Empty |
| **Containers** | Accordion, Collapsible, Popover, ScrollArea |
| **Groups** | Group, InputGroup, ToggleGroup, CheckboxGroup, Fieldset |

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

- `references/design-system-template.md` - Template for creating design system
- `references/ui-tips.md` - Visual design patterns
- `references/ux-tips.md` - UX and conversion tips
- `references/hugeicons.md` - Icon usage
- `references/vercel-guidelines.md` - Accessibility, performance
- `references/agent-browser.md` - Browser automation for screenshots and interactions
