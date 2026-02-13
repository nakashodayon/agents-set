# Marketing Block Catalog

Pre-built marketing section components in `apps/web/src/components/marketing/`.

## Directory Structure

```
marketing/
├── hero/           # Hero sections (6 variants)
├── features/       # Feature showcases (18 variants)
├── content/        # Content sections (7 variants)
├── pricing/        # Pricing tables + comparators (7 variants)
├── testimonials/   # Social proof (5 variants)
├── faqs/           # FAQ sections (4 variants)
├── stats/          # Statistics displays (4 variants)
├── integrations/   # Integration showcases (9 variants)
├── logo-cloud/     # Logo/brand grids (2 variants)
└── call-to-action/ # CTA sections (2 variants)
```

## Block Reference

### Hero (`marketing/hero/`)

| File | Style |
|------|-------|
| `hero-section-1.tsx` | Centered text + integration card grid, background image mask |
| `hero-section-2.tsx` | Split layout with product screenshot |
| `hero-section-3.tsx` | Minimal centered with animated gradient |
| `hero-section-4.tsx` | Full-width with overlay text |
| `hero-section-5.tsx` | Asymmetric with floating elements |
| `hero-section-one.tsx` | Classic centered hero with CTA |

### Features (`marketing/features/`)

| File | Style |
|------|-------|
| `features-1.tsx` | 2-col card grid with visual illustrations |
| `features-2.tsx` | Icon + text list layout |
| `features-3.tsx` | Bento grid with mixed sizes |
| `features-8.tsx` | Large feature cards with images |
| `features-9.tsx` | Tabbed feature showcase |
| `features-10.tsx` | Alternating left/right sections |
| `features-11.tsx` | Compact icon grid |
| `features-12.tsx` | Feature comparison cards |
| `features-one.tsx` ~ `features-eleven.tsx` | Additional numbered variants |

### Content (`marketing/content/`)

| File | Style |
|------|-------|
| `content-3.tsx` | Two-column text + image |
| `content-5.tsx` | Full-width with statistics |
| `content-6.tsx` | Minimal text section |
| `content-one.tsx` ~ `content-four.tsx` | Additional numbered variants |

### Pricing (`marketing/pricing/`)

| File | Style |
|------|-------|
| `pricing-1.tsx` | 3-tier card grid with highlighted plan |
| `pricing-2.tsx` | Horizontal comparison layout |
| `pricing-comparator-one.tsx` | Feature comparison table |
| `pricing-section-two.tsx` | Toggle monthly/yearly with cards |
| `comparator-1.tsx` ~ `comparator-3.tsx` | Detailed plan comparison tables |

### Testimonials (`marketing/testimonials/`)

| File | Style |
|------|-------|
| `testimonials-1.tsx` | Card grid with avatar + quote |
| `testimonials-2.tsx` | Carousel/slider layout |
| `testimonials.tsx` | Simple stacked quotes |
| `testimonials-two.tsx` | Two-column with highlight |
| `testimonials-three.tsx` | Masonry-style layout |

### FAQs (`marketing/faqs/`)

| File | Style |
|------|-------|
| `faqs-1.tsx` | Accordion style |
| `faqs-2.tsx` | Two-column grid |
| `faqs-3.tsx` | Search + categories |
| `faqs-5.tsx` | Simple expandable list |

### Stats (`marketing/stats/`)

| File | Style |
|------|-------|
| `stats-1.tsx` | Horizontal number row |
| `stats-2.tsx` | Card grid with icons |
| `stats-3.tsx` | Large centered numbers |
| `stats-4.tsx` | Animated counters |

### Integrations (`marketing/integrations/`)

| File | Style |
|------|-------|
| `integrations-1.tsx` ~ `integrations-8.tsx` | Various logo grids and connection diagrams |
| `integrations-two.tsx` | Categorized integration list |

### Logo Cloud (`marketing/logo-cloud/`)

| File | Style |
|------|-------|
| `logo-cloud-1.tsx` | Simple logo row |
| `logo-cloud-2.tsx` | Animated infinite slider |

### Call to Action (`marketing/call-to-action/`)

| File | Style |
|------|-------|
| `call-to-action-4.tsx` | Full-width banner with CTA |
| `call-to-action-two.tsx` | Split layout with form |

## Usage Pattern

```tsx
import HeroSection from "@/components/marketing/hero/hero-section-1"
import Features from "@/components/marketing/features/features-1"
import Pricing from "@/components/marketing/pricing/pricing-1"

export default function LandingPage() {
  return (
    <>
      <HeroSection />
      <Features />
      <Pricing />
    </>
  )
}
```

## Common Patterns Across Blocks

- All blocks use `@/components/ui/*` primitives (Card, Button, etc.)
- Section wrapper: `<section className="bg-background @container py-24">`
- Content container: `<div className="mx-auto max-w-2xl px-6">`
- Headings use `font-serif text-4xl font-medium` with `text-balance`
- Descriptions use `text-muted-foreground` with `text-balance`
- Grid layouts use `@container` queries for responsive behavior
- Icons from `lucide-react` and `@/components/ui/svgs/*`
