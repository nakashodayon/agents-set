# Design System Template

Copy this template to `.agents/design/design-system.md` and customize for your project.

---

# Design System

This document defines the core design tokens and guidelines for building consistent, beautiful UI/UX.

## Typography

### Font Family
```css
--font-sans: "YOUR_DISPLAY_FONT", -apple-system, BlinkMacSystemFont, sans-serif;
--font-mono: "JetBrains Mono", "Fira Code", Consolas, monospace;
```

### Type Scale (1.25 ratio)
| Level | Size | Weight | Line Height | Usage |
|-------|------|--------|-------------|-------|
| Display | 48px | 700 | 1.1 | Hero headlines |
| H1 | 38px | 700 | 1.2 | Page titles |
| H2 | 30px | 600 | 1.25 | Section headers |
| H3 | 24px | 600 | 1.3 | Subsections |
| H4 | 20px | 500 | 1.4 | Card titles |
| Body | 16px | 400 | 1.6 | Paragraphs |
| Small | 14px | 400 | 1.5 | Captions, labels |
| XSmall | 12px | 400 | 1.4 | Helper text |

### Typography Rules
- Use stronger font-weight for titles, lower contrast for subtitles
- Left alignment for readability (LTR languages)
- Line width: 500-700px max for paragraphs (or use `max-width: 65ch`)
- Max Semi-Bold (600) for UI text; Bold (700) only for headlines

## Color System

### Semantic Colors
```css
/* Primary - Brand color, use sparingly on most important elements */
--primary-50: #eff6ff;
--primary-100: #dbeafe;
--primary-500: #3b82f6;
--primary-600: #2563eb;
--primary-700: #1d4ed8;

/* Neutral - Text, backgrounds, borders */
--neutral-50: #fafafa;
--neutral-100: #f4f4f5;
--neutral-200: #e4e4e7;
--neutral-300: #d4d4d8;
--neutral-400: #a1a1aa;
--neutral-500: #71717a;
--neutral-600: #52525b;
--neutral-700: #3f3f46;
--neutral-800: #27272a;
--neutral-900: #18181b;

/* Success */
--success-500: #22c55e;
--success-600: #16a34a;

/* Warning */
--warning-500: #f59e0b;
--warning-600: #d97706;

/* Danger - Use for destructive/irreversible actions */
--danger-500: #ef4444;
--danger-600: #dc2626;
```

### Color Usage Rules
- Avoid over-usage of brand color; highlight only the most important elements
- Use tints & shades of main color for secondary elements
- Red for important/dangerous actions (delete, cancel subscription)
- Lower opacity for secondary info
- Use only 2-3 grays max
- Add color sparingly

## Spacing

### Spacing Scale (4px base)
```css
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 20px;
--space-6: 24px;
--space-8: 32px;
--space-10: 40px;
--space-12: 48px;
--space-16: 64px;
--space-20: 80px;
--space-24: 96px;
```

### Spacing Rules
- Use consistent spacing throughout the interface
- Whitespace separates elements better than dividers
- Double padding on edges when element isn't round

## Border Radius

### Radius Scale
```css
--radius-sm: 4px;
--radius-md: 8px;
--radius-lg: 12px;
--radius-xl: 16px;
--radius-2xl: 24px;
--radius-full: 9999px;
```

### Radius Rules
- Outer Radius = 2 * Inner Radius (for nested elements)
- Keep radius consistent across similar elements

## Shadows

```css
--shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);
--shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1);
--shadow-lg: 0 10px 15px -3px rgb(0 0 0 / 0.1);
--shadow-xl: 0 20px 25px -5px rgb(0 0 0 / 0.1);
```

## Dark Mode

- Use gray background with black foreground elements (not black bg + gray fg)
- Foreground elements (cards, toasts) should be pure black or near-black
- Add subtle shadow to make elements pop

## Icon Stroke Width

- Small icons (16px): strokeWidth 1.0-1.25
- Regular icons (24px): strokeWidth 1.5
- Large icons: strokeWidth 2.0
