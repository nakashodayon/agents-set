# Design System

This file defines the design tokens and UI rules used in this repository.

## Typography

### Font Family

```css
--font-sans: "Inter Variable", sans-serif;
--font-geist-sans: provided by next/font (Geist);
--font-geist-mono: provided by next/font (Geist Mono);
```

### Type Scale Guidance

| Level | Tailwind class guideline | Usage |
| --- | --- | --- |
| Hero | `font-serif text-4xl sm:text-5xl font-medium` | Landing hero headline |
| Section heading | `font-serif text-4xl font-medium` | Marketing section titles |
| Body | `text-base text-muted-foreground` | Paragraphs and supporting text |
| Small | `text-sm text-muted-foreground` | Meta text and helper copy |

### Typography Rules

- Use `text-balance` for headings.
- Use `text-pretty` for longer body copy.
- Keep UI text at `font-medium` or below; reserve heavier weight for headlines.

## Color System

### Semantic Tokens

The project uses semantic CSS variables mapped in `apps/web/src/index.css`:

```css
--background
--foreground
--card
--card-foreground
--popover
--popover-foreground
--primary
--primary-foreground
--secondary
--secondary-foreground
--muted
--muted-foreground
--accent
--accent-foreground
--destructive
--destructive-foreground
--border
--input
--ring
--info
--info-foreground
--success
--success-foreground
--warning
--warning-foreground
```

### Color Usage Rules

- Keep CTA as the highest-contrast element in each section.
- Prefer semantic tokens over hard-coded colors.
- Use `bg-background` / `bg-muted` alternation between sections.
- Avoid purple-heavy gradients and glow-heavy treatments.

## Spacing

### Spacing Rules

- Section vertical rhythm: `py-24` for marketing sections.
- Content container widths:
  - Reading: `max-w-2xl`
  - Wide marketing layout: `max-w-5xl`
- Horizontal padding baseline: `px-6`.

## Border Radius

### Radius Scale

```css
--radius: 0.625rem;
--radius-sm: calc(var(--radius) - 4px);
--radius-md: calc(var(--radius) - 2px);
--radius-lg: var(--radius);
--radius-xl: calc(var(--radius) + 4px);
--radius-2xl: calc(var(--radius) + 8px);
--radius-3xl: calc(var(--radius) + 12px);
--radius-4xl: calc(var(--radius) + 16px);
```

## Motion

- Do not add motion unless explicitly requested.
- If motion is needed, animate only `opacity` and `transform`.
- Keep interaction feedback at or below 200ms.

## Dark Mode

- Dark mode relies on semantic token remapping in `apps/web/src/index.css`.
- Always style components via semantic tokens so both themes remain consistent.
