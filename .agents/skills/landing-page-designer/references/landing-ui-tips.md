# Landing Page UI Design Tips

## Hero Section Patterns

### Layout Options
- **Centered**: Text center + CTA center (cleanest, most universal)
- **Split**: Text left + product screenshot right (shows product early)
- **Overlay**: Text over background image/video (dramatic, editorial)
- **Asymmetric**: Off-center text + floating decorative elements (distinctive)

### Hero Visual Hierarchy
1. Headline (largest, boldest)
2. Subheadline (50% opacity or muted color)
3. CTA button (high contrast, saturated)
4. Supporting visual (product screenshot, illustration)
5. Trust signal (logo row, user count)

### Background Treatments
- Radial gradient masks on images (`mask-radial-from-*`)
- Subtle noise/grain texture overlay
- CSS grid patterns with low opacity
- Blurred geometric shapes

## Feature Section Patterns

### Bento Grid
- Mix large and small cards in asymmetric grid
- Large cards for primary features, small for secondary
- Use `grid-cols-2` + `row-span-2` for visual variety

### Icon + Text Grid
- 3-4 columns on desktop, 1-2 on mobile
- Consistent icon style and size
- Short title (3-5 words) + 1-2 sentence description

### Alternating Sections
- Image left / text right, then swap
- Creates visual rhythm down the page
- Good for detailed feature explanations

## Section Transitions

- Use alternating `bg-background` and `bg-muted/50` backgrounds
- Add `py-24` consistent vertical padding between sections
- Subtle separators: `<Separator />` or gradient dividers
- Avoid harsh color changes between adjacent sections

## Card Design for Marketing

- `variant="outline"` for feature cards
- `variant="default"` with `ring-primary` for highlighted pricing
- Visual illustrations inside cards (not just icons)
- Consistent padding: `p-6` for all marketing cards

## Responsive Breakpoints

```
@container patterns:
- @3xl: 3-column layouts (pricing, features)
- @xl: 2-column layouts (features, content)
- Default: single column (mobile)
```

## Typography for Landing Pages

- Hero headline: `font-serif text-4xl sm:text-5xl font-medium`
- Section heading: `font-serif text-4xl font-medium`
- Body text: `text-muted-foreground text-balance`
- Stat numbers: `font-serif text-4xl font-medium`
- Use `text-balance` on ALL headings
- Use `text-pretty` on ALL body paragraphs

## Spacing Rhythm

- Section padding: `py-24` (consistent)
- Content max-width: `max-w-2xl` (reading) or `max-w-5xl` (wide layouts)
- Card gaps: `gap-3` (tight) or `gap-6` (breathing room)
- Heading to content: `mt-4`
- Section header to grid: `mt-12`

## Trust & Credibility Visuals

- Logo cloud: grayscale logos, full color on hover
- Testimonial avatars: real photos, rounded-full
- Star ratings with filled/empty states
- "As seen in" media logos
- Security badges near payment/signup
