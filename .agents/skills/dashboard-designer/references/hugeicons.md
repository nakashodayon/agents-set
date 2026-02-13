# Hugeicons Usage Guide

Comprehensive icon library for React applications.

## Installation

```bash
# Core package
npm install @hugeicons/react

# Free icons
npm install @hugeicons/core-free-icons

# Pro icons (requires authentication)
npm install @hugeicons-pro/core-stroke-rounded
npm install @hugeicons-pro/core-solid-rounded
# ... other styles
```

## Available Styles

| Style | Package |
|-------|---------|
| Stroke Rounded | `@hugeicons-pro/core-stroke-rounded` |
| Stroke Sharp | `@hugeicons-pro/core-stroke-sharp` |
| Stroke Standard | `@hugeicons-pro/core-stroke-standard` |
| Solid Rounded | `@hugeicons-pro/core-solid-rounded` |
| Solid Sharp | `@hugeicons-pro/core-solid-sharp` |
| Solid Standard | `@hugeicons-pro/core-solid-standard` |
| Bulk Rounded | `@hugeicons-pro/core-bulk-rounded` |
| Duotone Rounded | `@hugeicons-pro/core-duotone-rounded` |
| Twotone Rounded | `@hugeicons-pro/core-twotone-rounded` |
| Free Icons | `@hugeicons/core-free-icons` |

## Basic Usage

```tsx
import { HugeiconsIcon } from '@hugeicons/react'
import { Notification03Icon } from '@hugeicons/core-free-icons'

function App() {
  return (
    <HugeiconsIcon 
      icon={Notification03Icon} 
      size={24} 
      color="currentColor" 
      strokeWidth={1.5} 
    />
  )
}
```

## Props Reference

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `icon` | `IconSvgObject` | Required | Icon component from icon package |
| `altIcon` | `IconSvgObject` | - | Alternative icon for states/animations |
| `showAlt` | `boolean` | false | Display altIcon instead of main icon |
| `size` | `number` | 24 | Icon size in pixels |
| `color` | `string` | currentColor | CSS color value |
| `strokeWidth` | `number` | 1.5 | Stroke width (for stroke icons) |
| `className` | `string` | - | Additional CSS classes |

## MCP Tools for Icon Discovery

### Search Icons
Find icons by name or tags:
```
mcp__hugeicons__search_icons({ query: "home, notification, settings" })
```

Use comma-separated queries for multiple searches.

### List All Icons
Get complete icon index:
```
mcp__hugeicons__list_icons()
```

### Get Icon Glyphs
Get unicode glyphs for an icon:
```
mcp__hugeicons__get_icon_glyphs({ icon_name: "home-01" })
```

### Get Specific Style Glyph
Get glyph for specific icon + style:
```
mcp__hugeicons__get_icon_glyph_by_style({ 
  icon_name: "home-01", 
  style: "stroke-rounded" 
})
```

Available styles:
- `stroke-rounded`
- `stroke-sharp`
- `stroke-standard`
- `solid-rounded`
- `solid-sharp`
- `solid-standard`
- `bulk-rounded`
- `duotone-rounded`
- `twotone-rounded`

## Common Icon Names

### Navigation
- `home-01`, `home-02`
- `menu-01`, `menu-02`
- `arrow-left-01`, `arrow-right-01`
- `chevron-up`, `chevron-down`

### Actions
- `add-01`, `add-02`
- `delete-01`, `delete-02`
- `edit-01`, `edit-02`
- `search-01`, `search-02`
- `settings-01`, `settings-02`

### Communication
- `notification-01`, `notification-02`
- `mail-01`, `mail-02`
- `chat-01`, `chat-02`
- `call-01`, `call-02`

### User
- `user-01`, `user-02`
- `user-group-01`
- `profile-01`

### Status
- `check-01`, `check-02`
- `close-01`, `close-02`
- `warning-01`
- `info-01`

## Best Practices

1. **Consistent sizing** - Use same size for icons in similar contexts
2. **Match stroke width** - Keep strokeWidth consistent across UI
3. **Use currentColor** - Inherits text color for easy theming
4. **Icon + Label** - Pair icons with text labels for accessibility
5. **Meaningful icons** - Choose icons that clearly represent actions
