# UI Design Tips

Actionable visual design patterns for building better interfaces.

## Authentication

### Social Login
- Place social login buttons on top, email/password below
- Social login boosts conversion (easier to join)
- Always offer email option for privacy-oriented users

## Menus & Navigation

### Better Menus
- Add icon next to every action for visual identification
- Highlight active tab
- Icons help users identify actions without reading

### Headers
- Strong font-weight for title
- 1.25x type scale ratio (40px title → 32px subtitle)
- Lower contrast for subtitle
- Proper line-height (1.6 for body text)
- Left alignment for readability

## Sidebar Labels

### Don't Align to Selected State
- Align sidebar labels to the default/non-selected state
- Selected state often has background highlight that shifts text
- Cleaner look when labels stay in consistent position
- Prevents layout shift when selecting items

## Visual Hierarchy

### The Gutenberg Principle (Z-Pattern)
- Eyes travel top-left → top-right → bottom-left → bottom-right
- Place CTA at the end of this flow

### Hacking Visual Hierarchy
- Reduce opacity of secondary info
- Use bold font-weight to emphasize
- Scale title size with fixed ratio (1.25x)
- Arrange elements to left side (LTR users)
- Group related elements together

### Distinguishing Elements
- Change background color for selected items
- Use multiple visual indicators (color + icon)
- Helps accessibility (color blind users)

## Typography & Font Weight

### Less is More
- Pick only 1-2 font sizes for most UI
- Use only a few grays (2-3 max)
- Add color sparingly
- Designs with 3+ font weights, 6+ grays, and 4+ text sizes look cluttered
- Strip back for instant improvement

### Drop the Damn Weight
- Challenge: don't go above Semi-Bold (600) in your UI
- Interface looks much cleaner with lighter weights
- Bold (700+) should be reserved for headlines only
- Semi-bold for emphasis, regular for body

### Beware of Font Weight Messing Up UI
- Auto Layout can report alignment as fine when it's visually off
- Manually adjust font height to fix vertical centering
- Tip: Inter font doesn't have this problem, but many typefaces do
- Always visually verify text alignment in buttons

## Icons

### Adjust Icon Stroke Width Based on Size
- Smaller icons (16px): use strokeWidth 1.0 or 1.25
- Regular icons (24px): use strokeWidth 1.5
- Larger icons: can use strokeWidth 2.0
- Thinner strokes look better at small sizes

### Icons With Labels
- Icons can confuse or be misinterpreted
- Add subtle text label near icon
- Essential for mobile (no hover effects)

## Dark Mode

### Gray Background, Black Foreground
- Don't use black background with gray foreground elements
- Use gray/dark-gray background instead
- Foreground elements (cards, toasts) should be pure black or near-black
- Add subtle shadow to make elements pop
- Results in cleaner, more polished dark UI

## Buttons & CTAs

### Always Have a CTA
- CTA above the fold section
- Many visitors never scroll down
- Offer immediate conversion option

### Better Link Buttons
- Traditional button often works better than plain link
- Make copy actionable
- Hint at the action they initiate

### Consistent Buttons
- Keep button styles consistent throughout UI
- Single primary CTA for top screen
- Don't confuse visitors with different button styles

### Delete Modal Copy
- Avoid generic "Yes" / "No" buttons
- Use sentences that communicate button actions clearly
- Example: "Delete project" / "Keep project"

## Dangerous Actions

### De-emphasize Dangerous Actions
- Prioritize default action over dangerous one
- Use multiple traits: color, size, type, placement
- Make dangerous action look secondary

### Validate Deletion
- Never allow deletion without validation
- Support inline or popup confirmation
- Consider undo functionality

## Cards

### Make Cards Clickable
- Don't rely only on hover effects
- Use actionable button to prompt clickability
- Never leave things to user imagination

### Card Border Radius
- Rule: Outer Radius = 2 * Inner Radius
- Round images look weird in cards with small border-radius

### Padding on Rounded Cards
- Double padding on edges with non-round elements (icons, text)
- Same padding looks off when element on edge isn't round

## Forms & Inputs

### Self-Explanatory Inputs
- Use placeholder text to guide users (not just repeat label)
- Use predefined values for common inputs (country codes)
- Limit wrong input sources

### Pick the Correct Element
- Number picker for small integer values (cart quantities)
- Most users buy 1-2 items; +/- buttons are quicker

### Labels
- Use visual representation of selected value when possible
- Example: Capitalization labels showing actual appearance
- Color pickers with labels for accessibility

## Layout & Spacing

### Align Uneven Elements
- Set same width for all elements
- Pick width of biggest element
- Even spacing can look off with different-sized items

### Avoid Fullwidth Paragraphs
- Limit line width: 500-700px max
- Or use `max-width: 65ch` in CSS

### Visual Separation
- Prefer whitespace over dividers
- Whitespace = cleaner UI, less cognitive effort
- Use dividers only between major sections

## Charts

### Choose Chart Types Carefully
- Bar charts for limited x-axis options
- Line charts can introduce false intermediate values
- Match chart type to data structure

## Avatars

### Transparent Avatar Fallback
- Add subtle border matching background
- Add background color same as app background
- Prevents UI inconsistencies with PNG avatars

## Responsiveness

### Responsive Tooltips
- Classic hover tooltips don't work on mobile
- Add clickable help icon for mobile
- Show tooltip on tap

## Supporting Elements

### Display Keyboard Shortcuts
- Place shortcut keys next to action button
- Users don't need to remember actions
- Leverages Fitts's Law

## Hero Section

### Direct Attention with Media
- Use visuals to direct user attention
- Humans follow another person's line of sight
- Prompt focus on elements or scrolling

### Prompt Scroll
- Show glimpse of next section
- Communicates more information below
- Creates curiosity to explore

## Pricing

### Highlight Best Offer
- Make best pricing plan pop out
- Use multiple design techniques: color, size, shadow
- Help users identify most popular plan
