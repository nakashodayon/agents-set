# Vercel Web Interface Guidelines

Official guidelines from Vercel for building high-quality web interfaces.

Source: https://github.com/vercel-labs/web-interface-guidelines

## Accessibility

### Buttons & Labels
- Icon-only buttons require `aria-label`
- Form controls need `<label>` or `aria-label`
- Use `<button>` for actions, `<a>`/`<Link>` for navigation
- Never use `<div onClick>` for interactive elements

### Images & Icons
- Images require `alt` text (use `alt=""` for decorative images)
- Decorative icons need `aria-hidden="true"`

### Keyboard & Screen Readers
- Interactive elements must support keyboard navigation (`onKeyDown`/`onKeyUp`)
- Asynchronous updates require `aria-live="polite"`
- Prioritize semantic HTML over ARIA
- Headings should be hierarchical (`<h1>`–`<h6>`)
- Include skip link for main content
- Heading anchors need `scroll-margin-top`

## Focus States

- Interactive elements need visible focus indicators: `focus-visible:ring-*`
- Never use `outline-none` without providing a focus replacement
- Prefer `:focus-visible` over `:focus`
- Use `:focus-within` for compound controls

## Forms

### Input Configuration
- Inputs need `autocomplete` and meaningful `name` attributes
- Use semantic input types (`email`, `tel`, `url`, `number`) with appropriate `inputmode`
- Disable spellcheck on emails, codes, usernames
- Use `autocomplete="off"` on non-auth fields to prevent password manager conflicts

### UX Rules
- Never prevent paste functionality
- Labels must be clickable via `htmlFor` or wrapping
- Checkboxes/radios: combine label and control into single hit target
- Placeholders end with `…` and demonstrate pattern

### Submission
- Submit buttons stay enabled until request begins
- Show spinner during processing
- Display errors inline near fields
- Focus first error on submission
- Warn users before navigation with unsaved changes

## Animation

- Respect `prefers-reduced-motion` preference
- Animate only `transform` and `opacity` properties
- Avoid `transition: all`—list properties explicitly
- Set correct `transform-origin`
- SVG transforms: apply to `<g>` wrapper with `transform-box` and `transform-origin`
- Animations must respond to user input mid-sequence

## Typography

### Characters
- Use ellipsis character `…` not three periods
- Use curly quotes `"` `"` instead of straight quotes
- Apply non-breaking spaces: `10&nbsp;MB`, `⌘&nbsp;K`, brand names
- Loading states end with `…`

### Formatting
- Use `font-variant-numeric: tabular-nums` for numeric columns
- Apply `text-wrap: balance` or `text-pretty` to headings

## Content Handling

- Text containers handle overflow: `truncate`, `line-clamp-*`, or `break-words`
- Flex children require `min-w-0` for text truncation
- Handle empty states explicitly
- Anticipate variable user-generated content lengths

## Images

- `<img>` requires explicit `width` and `height` (prevents CLS)
- Below-fold images: `loading="lazy"`
- Above-fold critical images: `priority` or `fetchpriority="high"`

## Performance

- Virtualize lists with >50 items
- Avoid layout reads in render cycles
- Batch DOM operations
- Prefer uncontrolled inputs
- Add `<link rel="preconnect">` for CDN domains
- Preload critical fonts with `font-display: swap`

## Navigation & State

- URL reflects application state (filters, tabs, pagination, panels)
- Use `<a>`/`<Link>` for navigation (supports Cmd/Ctrl+click)
- Sync stateful UI with URL parameters
- Require confirmation for destructive actions

## Touch & Interaction

- Apply `touch-action: manipulation`
- Set `-webkit-tap-highlight-color` intentionally
- Use `overscroll-behavior: contain` in modals/drawers
- Disable text selection during drag operations
- Use `autoFocus` sparingly on desktop; avoid on mobile

## Safe Areas & Layout

- Full-bleed layouts use `env(safe-area-inset-*)` 
- Prevent unwanted scrollbars via `overflow` management
- Prefer Flexbox/Grid over JavaScript measurement

## Dark Mode & Theming

- Set `color-scheme: dark` on `<html>` for dark themes
- Match `<meta name="theme-color">` to page background
- Explicitly style native `<select>` elements for dark mode

## Locale & i18n

- Use `Intl.DateTimeFormat` for dates/times
- Use `Intl.NumberFormat` for numbers/currency
- Detect language via `Accept-Language` header or `navigator.languages`

## Hydration Safety

- Controlled inputs require `onChange` handlers
- Guard against hydration mismatches in date/time rendering
- Minimize `suppressHydrationWarning` usage

## Hover & Interactive States

- Buttons/links need `hover:` states
- Interactive states increase contrast relative to default appearance

## Content & Copy

- Use active voice
- Apply Title Case to headings/buttons
- Use numerals for counts
- Write specific button labels
- Include resolution/next steps in error messages
- Use second person perspective
- Use `&` in space-constrained contexts

## Anti-patterns (Avoid These)

| Anti-pattern | Why |
|--------------|-----|
| `user-scalable=no` or `maximum-scale=1` | Disables zoom accessibility |
| `onPaste` with `preventDefault` | Blocks user convenience |
| `transition: all` | Performance and unintended side effects |
| `outline-none` without focus-visible | Breaks keyboard accessibility |
| Navigation without `<a>` tags | Breaks Cmd/Ctrl+click, SEO |
| Interactive `<div>`/`<span>` | Use `<button>` instead |
| Images without dimensions | Causes layout shift (CLS) |
| Unvirtualized arrays (>50 items) | Performance issues |
| Form inputs without labels | Accessibility violation |
| Icon buttons without `aria-label` | Screen reader issues |
| Hardcoded date/number formatting | i18n issues |
| Unjustified `autoFocus` | Bad mobile UX |
