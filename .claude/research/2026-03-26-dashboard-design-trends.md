# Dashboard & Productivity Tool Design Trends 2025-2026

Research conducted: March 26, 2026
Context: Claude Hub — Next.js 16 + React 19 + Tailwind v4 + shadcn/ui + OKLCH color system

---

## Executive Summary

The 2025-2026 dashboard design landscape has converged around several clear winners: **bento grids** for layout, **subtle glassmorphism** for depth, **OKLCH** for color (you're already ahead here), **command palettes** as primary navigation, and **micro-interactions** that feel purposeful rather than decorative. The "content-dense but visually calm" aesthetic pioneered by Linear, Vercel, and Raycast is now the standard that award-winning dashboards follow.

Your current Claude Hub design is already well-positioned with OKLCH colors, Inter + JetBrains Mono fonts, and a clean sidebar layout. The recommendations below focus on high-impact upgrades that align with what's winning awards right now.

---

## 1. Layout: Bento Grids (The Dominant Pattern)

### What's Winning

Bento grid layouts — modular, card-based arrangements with varied cell sizes — are the single most dominant dashboard layout pattern in 2025-2026. Popularized by Apple, Microsoft, Linear, and now standard across award-winning dashboards on Awwwards and Dribbble.

### Specific Patterns

- **Dashboard homepage**: 4-6 column grid on desktop, with stat cards spanning 1 column, activity feeds spanning 2, and featured content spanning 2-3 columns
- **Card size hierarchy**: Small (1x1) for single metrics, Medium (2x1) for sparkline charts, Large (2x2) for detailed visualizations, Wide (3x1 or 4x1) for timelines/feeds
- **Gap consistency**: 12-16px gaps between all cards (uniform), with 16px being the sweet spot
- **Max visible cards**: 8-12 on initial viewport. More than 15 visible simultaneously loses organizational benefit
- **Dense auto-flow**: `grid-auto-flow: dense` prevents gaps when cards span multiple cells

### Implementation for Claude Hub Dashboard (page.tsx)

Your current dashboard uses a simple `grid lg:grid-cols-5 gap-12` layout. The upgrade path:

```css
/* Bento grid base */
.bento-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  grid-auto-rows: minmax(120px, auto);
  gap: 16px;
  grid-auto-flow: dense;
}

/* Card spans */
.bento-sm { } /* 1x1 default */
.bento-md { grid-column: span 2; }
.bento-lg { grid-column: span 2; grid-row: span 2; }
.bento-wide { grid-column: span 3; }
.bento-full { grid-column: 1 / -1; }

/* Responsive */
@media (max-width: 1024px) { .bento-grid { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 768px) { .bento-grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 480px) { .bento-grid { grid-template-columns: 1fr; } }
```

### Recommended Dashboard Layout

```
[Greeting + Stats Row]  ← full width, no card, just typography
[Task Stats 1x1] [Task Stats 1x1] [Activity Feed 2x2]
[Projects 2x1]          [Activity Feed cont.]
[Memory Stats 2x1]     [Quick Actions 2x1]
```

### References
- Apple's marketing pages and iOS widgets
- Tailwind UI bento grid components: https://tailwindcss.com/plus/ui-blocks/marketing/sections/bento-grids
- shadcn bento grid: https://shadcnstudio.com/blocks/bento-grid/bento-grid
- Bento grid gallery: https://bentogrids.com/

---

## 2. Cards: Subtle Glassmorphism + Depth

### What's Winning

Pure glassmorphism (heavy blur, high transparency) is losing favor. The 2026 trend is **subtle glassmorphism** — just enough translucency to create depth without sacrificing readability. Think "frosted hint" not "frosted glass."

### Specific Patterns

- **Background**: `backdrop-filter: blur(12-16px)` with very low opacity backgrounds (5-10% white in dark mode, 40-60% white in light mode)
- **Border**: 1px border with `rgba(255,255,255,0.08)` in dark mode for edge definition
- **Shadow**: Layered shadows — a tight shadow for the card edge + a diffused shadow for elevation
- **Hover state**: Subtle scale (1.01-1.02), increased shadow spread, slight blur increase
- **NO heavy blur**: Blur values above 20px look dated. 8-16px is the sweet spot
- **Dark mode is where it shines**: Glassmorphism works best on dark interfaces where translucent layers create element separation without adding extra colors

### Implementation

```css
/* 2026 card style — subtle glassmorphism */
.glass-card {
  background: oklch(0.99 0.004 80 / 0.6);        /* light mode */
  backdrop-filter: blur(12px);
  border: 1px solid oklch(0.90 0.008 80 / 0.5);
  border-radius: var(--radius-lg);
  box-shadow:
    0 1px 2px oklch(0 0 0 / 0.04),
    0 4px 16px oklch(0 0 0 / 0.04);
  transition: all 0.2s ease;
}

.dark .glass-card {
  background: oklch(0.20 0.012 55 / 0.4);
  border: 1px solid oklch(1 0 0 / 0.06);
  box-shadow:
    0 1px 2px oklch(0 0 0 / 0.2),
    0 4px 16px oklch(0 0 0 / 0.15);
}

.glass-card:hover {
  transform: translateY(-1px);
  box-shadow:
    0 2px 4px oklch(0 0 0 / 0.06),
    0 8px 24px oklch(0 0 0 / 0.06);
}
```

### References
- Muzli 2026 dashboard inspirations: LifeStats fitness dashboard, ZenWallet crypto dashboard
- Dark interfaces with glowing accents: Hynex Healthcare, NobleFinance
- https://muz.li/blog/best-dashboard-design-examples-inspirations-for-2026/

---

## 3. Sidebar Navigation

### What's Winning

The collapsible sidebar with icon-only collapsed state is the undisputed standard. Every major product (Linear, Notion, Vercel, GitHub, Figma) uses it.

### Specific Patterns

- **Expanded width**: 240-260px (your current range looks correct)
- **Collapsed width**: 48-64px (icon-only with tooltips on hover)
- **Collapse toggle**: Persistent, clearly visible, keyboard shortcut (typically `[` or `Ctrl+B`)
- **Persistence**: Save collapsed state in localStorage
- **Floating variant**: Sidebar overlays content on mobile, slides in from left
- **Active state**: Left border accent (you already have this) OR background highlight with rounded corners
- **Section grouping**: Thin separators between nav groups, uppercase tiny labels for sections
- **Bottom-pinned items**: Settings and user profile pinned to sidebar bottom
- **Search in sidebar**: Compact search trigger at top of sidebar (you already have this with GlobalSearch)

### Specific Upgrade Recommendations for Claude Hub

Your current sidebar already follows most patterns well. Upgrades to consider:

1. **Add collapsible icon-only mode** (the biggest gap vs. industry standard)
2. **Pin Settings to bottom** of nav instead of mid-list
3. **Group nav items**: Primary (Dashboard, Tasks, Projects) / Secondary (Memory, Retro, Logs) / Utility (Settings, Guide)
4. **Add keyboard shortcut** `Cmd+B` or `[` to toggle sidebar
5. **Tooltip on collapsed icons** using shadcn Tooltip component

### shadcn Sidebar Reference
- shadcn/ui sidebar component supports `collapsible="icon"` mode with 48px collapsed width
- https://ui.shadcn.com/docs/components/radix/sidebar

---

## 4. Command Palette / Spotlight Search

### What's Winning

Command palettes (Cmd+K) are now **expected** in any quality productivity tool. Every major dashboard product has one. The pattern was popularized by Raycast and Linear, built on the `cmdk` library by Paco Coursey.

### Specific Patterns

- **Trigger**: `Cmd+K` (Mac) / `Ctrl+K` (Windows) — universally expected
- **Visual**: Centered modal overlay with subtle backdrop blur
- **Search input**: Large, prominent, with placeholder like "Search or run a command..."
- **Result sections**: Grouped by type (Pages, Tasks, Projects, Commands, Recent)
- **Keyboard navigation**: Arrow keys for selection, Enter to execute, Escape to close
- **Recent items**: Show most recent searches/actions when palette is empty
- **Fuzzy matching**: Users expect typo-tolerant search
- **Command actions**: Beyond search — create task, navigate, toggle theme, etc.
- **Contextual results**: Different results based on current page context

### Implementation

You already have `GlobalSearch` component. The upgrade would be:
- Move from sidebar-embedded search to a proper centered modal command palette
- Add command actions (not just search results)
- Add keyboard-only navigation
- Add recent items section
- Consider using `cmdk` library (powers Linear, Raycast, Vercel) with shadcn Command component

### Reference Implementation
- shadcn Command component: https://www.shadcn.io/ui/command
- cmdk library: https://github.com/pacocoursey/cmdk
- Maggie Appleton's command bar research: https://maggieappleton.com/command-bar

---

## 5. Micro-interactions & Animations

### What's Winning

Purposeful, subtle animations that communicate state changes. NOT decorative flourishes. The 2026 mantra is: "every animation should answer a question the user didn't know they had."

### Specific Patterns

**Page Transitions**
- Staggered fade-up on page load (you already have `animate-fade-up stagger-1/2/3`)
- Keep stagger delays short: 50-80ms between items
- Use `transform` + `opacity` only for 60fps performance

**Card Interactions**
- Hover: `translateY(-1px)` + shadow increase (subtle lift)
- Click/press: `scale(0.98)` for 100ms (haptic press feel)
- State change: Color transition over 200ms with ease-out

**Data Updates**
- Number counters: Animate from 0 to value on first load (spring easing)
- Status changes: Brief highlight flash on the changed element
- New items: Slide in from top/left with opacity fade

**Drag & Drop (Kanban)**
- Dragged card: `scale(1.03)` + increased shadow + slight rotation (2-3deg)
- Drop zones: Subtle pulse/highlight on valid targets
- Reorder: Smooth 200ms position transitions for displaced cards

**Scroll-triggered**
- Fade-in on scroll for below-fold content
- Use `IntersectionObserver` — not scroll event listeners
- Keep animations under 300ms total duration

### Library Recommendation

- **Framer Motion** (now `motion`): Best for React — 40% less code than GSAP for common patterns
- Performance budget: Max 50KB bundle increase, min 55 FPS, max 0.05 CLS impact
- https://motion.dev/docs/react-scroll-animations

### Specific Animation CSS Values

```css
/* Hover lift */
.card-hover {
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.card-hover:hover {
  transform: translateY(-2px);
}

/* Press feedback */
.pressable:active {
  transform: scale(0.98);
  transition: transform 0.1s ease;
}

/* Staggered entrance */
@keyframes fade-up {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
.animate-fade-up {
  animation: fade-up 0.4s ease-out forwards;
}
.stagger-1 { animation-delay: 0ms; }
.stagger-2 { animation-delay: 60ms; }
.stagger-3 { animation-delay: 120ms; }
.stagger-4 { animation-delay: 180ms; }
```

---

## 6. Color System (OKLCH)

### Current Status

You're already using OKLCH for your entire color system — this is ahead of the curve. OKLCH reached 93% browser support in early 2026 and is now the recommended standard. Tailwind v4 uses OKLCH for its default palette.

### What's Trending in 2025-2026 Palettes

**Dashboard Color Trends:**
- **Warm neutrals over cool grays**: Hue 55-80 range for grays (you're using ~55-80, good)
- **Muted accent colors**: Lower chroma (0.10-0.15) instead of saturated primaries
- **Dark mode with warmth**: Background at L:0.14-0.18 with slight warm hue, not pure black
- **Single accent color**: One primary accent (terracotta/rust, indigo, teal) with neutral supporting palette
- **Status colors with semantic meaning**: Green/success, blue/info, amber/warning, red/danger (you have this)

**Specific Palettes Winning Awards:**
- Beige + terracotta (warm productivity tools)
- Dark navy + mint green (developer dashboards)
- Nearly black + lavender accents (premium SaaS)
- Warm gray + coral/rust accent (the Linear aesthetic)

### Upgrade Recommendations

Your current palette is solid. Minor refinements:

1. **Increase border contrast slightly in dark mode** — `oklch(0.30...)` could go to `oklch(0.28...)` for sharper card definition
2. **Add a subtle gradient accent** for premium feel on key CTAs:
   ```css
   .gradient-accent {
     background: linear-gradient(135deg, oklch(0.52 0.17 28), oklch(0.48 0.15 40));
   }
   ```
3. **Consider chart color differentiation** — your chart-1 through chart-5 use different hues which is correct, but ensure minimum chroma difference of 0.05 between adjacent colors for accessibility

---

## 7. Typography

### What's Winning

Your font stack (Inter/DM Sans + JetBrains Mono) is exactly what top-tier dashboards use. Inter remains the #1 UI font in 2026, and pairing it with JetBrains Mono for code blocks is the standard developer tool pattern.

### Specific Trends

**Fluid Typography**
- Use CSS `clamp()` for responsive heading sizes
- Base body: `clamp(0.875rem, 0.8rem + 0.25vw, 1rem)` (14-16px)
- Headings: `clamp(1.25rem, 1rem + 0.75vw, 1.75rem)`

**Variable Font Optimization**
- Inter Variable: Single file covers all weights (reduces HTTP requests)
- Use `font-display: swap` for fast initial render
- Subset fonts to Latin for smaller file sizes

**Dashboard-Specific Typography**
- Stat numbers: Display weight (700+), larger size, tabular figures (`font-variant-numeric: tabular-nums`)
- Labels: Small caps or uppercase tracking (0.1-0.15em), 11-12px, medium weight — you're already doing this well
- Body: 14px base, 1.5-1.6 line height
- Code: JetBrains Mono at 13px, slightly reduced line height (1.4)

### Your Current Implementation

You're using `font-display` for headings (stat numbers, section labels) which aligns with trends. The `text-xs font-medium uppercase tracking-[0.15em]` pattern for section headers is exactly the Linear/Vercel pattern.

---

## 8. Skeleton Loading

### What's Winning

Skeleton screens with shimmer effects are now standard — spinners look dated. Every quality dashboard uses content-shaped placeholders.

### Specific Patterns

- **Match final layout**: Skeletons should mirror the exact size and position of loaded content
- **Shimmer direction**: Left-to-right wave (perceived as faster than pulse)
- **Shimmer speed**: 1.5-2 second cycle, slow and gentle
- **Unified shimmer**: Use `background-attachment: fixed` so all skeleton elements share one shimmer wave
- **Color**: 5-8% lighter than background in light mode, 3-5% lighter in dark mode
- **Duration**: Show skeleton if load takes >200ms; under 200ms, show nothing (avoids flash)
- **Hierarchy**: Larger blocks for headings, thinner blocks for text lines, circles for avatars

### Implementation

```css
.skeleton {
  background: linear-gradient(
    90deg,
    oklch(0.93 0.008 80) 0%,
    oklch(0.96 0.004 80) 50%,
    oklch(0.93 0.008 80) 100%
  );
  background-size: 200% 100%;
  background-attachment: fixed;
  animation: shimmer 1.8s ease-in-out infinite;
  border-radius: var(--radius-md);
}

.dark .skeleton {
  background: linear-gradient(
    90deg,
    oklch(0.22 0.01 55) 0%,
    oklch(0.26 0.008 55) 50%,
    oklch(0.22 0.01 55) 100%
  );
  background-size: 200% 100%;
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

### Reference
- Your `loading.tsx` currently shows a spinner — replace with page-shaped skeletons
- NN/g skeleton screens research: https://www.nngroup.com/articles/skeleton-screens/

---

## 9. Empty States

### What's Winning

Empty states are now treated as onboarding moments, not error states. The best designs use illustration + action prompt + contextual guidance.

### Specific Patterns

- **Friendly copy**: "Your story starts here" (you already do this) > "No data found"
- **Single CTA**: One clear action button ("Create your first task")
- **Minimal illustration**: Simple line art or icon, not elaborate graphics
- **Contextual hints**: Brief explanation of what the section will contain once populated
- **Progressive disclosure**: Show sample data or templates to reduce "blank canvas" anxiety

### Specific Recommendations for Claude Hub

- Task board empty state: "No tasks yet. Create one with the + button above, or use Claude to create tasks via MCP."
- Activity feed empty: "Activity will appear here as you work. Create a task to get started."
- Memory browser empty: "Sessions and observations will populate as you use Claude. Start a coding session to begin building memory."
- Project detail empty tabs: Show a ghost preview of what populated state looks like (faded/transparent)

---

## 10. Kanban Board / Task Board

### What's Winning

Modern kanban boards are moving away from the "Trello column" look toward more sophisticated interaction patterns.

### Specific Trends

- **Compact cards**: Minimal info visible by default — title, priority badge, maybe assignee avatar
- **Expandable detail**: Click to expand in-place or open a slide-over panel (not navigate away)
- **Swimlane alternatives**: Group by project/priority/label using collapsible sections within columns
- **Smooth drag**: Card elevates (scale 1.02-1.03 + shadow) during drag, placeholders show insertion point
- **Inline editing**: Edit title/status directly on the card without opening a modal
- **Keyboard shortcuts**: `c` to create, `e` to edit, arrow keys to navigate, `1-4` to set priority
- **Filter persistence**: Remember active filters in URL params or localStorage
- **Column counts**: Show count badges on column headers

### References
- Linear's issue board: Compact cards, keyboard-first navigation, smooth animations
- Notion's database board view: Flexible grouping, inline editing, customizable properties

---

## 11. Settings Pages

### What's Winning

Progressive disclosure is the key pattern for settings pages in 2025-2026.

### Specific Patterns

- **Sectioned layout**: Vertical sections with clear headings, not tabs (tabs hide settings)
- **Inline descriptions**: Each setting has a brief description directly below the label
- **Toggle vs. dropdown**: Use toggles for binary, dropdowns for multiple choice
- **Save behavior**: Auto-save with toast confirmation > explicit save buttons (for non-destructive settings)
- **Danger zone**: Destructive actions grouped at bottom, visually separated, with confirmation dialogs
- **Search within settings**: For pages with 15+ settings, add a search/filter
- **Grouped by concern**: General / Appearance / Editor / Integrations / Advanced

---

## 12. Memory / Knowledge Base Browsers

### What's Winning

Drawing from Notion, Obsidian, and the "second brain" movement:

### Specific Patterns

- **Card grid with preview**: Each memory/observation as a card with title, type badge, date, and 2-line preview
- **Faceted filtering**: Filter by type, date range, project — use pill/chip selectors, not dropdowns
- **Search with highlighting**: Full-text search results with matched terms highlighted in yellow/accent
- **Timeline view**: Chronological feed with date separators (like a chat history)
- **Graph/connection view**: (Obsidian-style) Visualize connections between memories — aspirational but powerful
- **Expand in-place**: Click a card to expand to full detail without navigation
- **Type color coding**: Each observation type (decision, bugfix, feature, etc.) gets a distinct badge color
- **Stats dashboard**: Session count, observation count, top types — you already have this

---

## 13. Data Visualization in Dashboards

### What's Winning

Minimal, clean chart designs with interactivity. "Less chrome, more data."

### Specific Trends

- **No chart borders**: Remove box/frame around charts, let the data breathe
- **Muted grid lines**: Very subtle (2-3% contrast), or remove entirely and use only axis labels
- **Single color + shades**: Use one hue with varying lightness rather than rainbow palettes
- **Sparklines**: Tiny inline charts within stat cards — no axes, just the trend line
- **Interactive tooltips**: Hover for precise values, not cluttered labels on every data point
- **Area fills at 5-10% opacity**: Fill under line charts with very low opacity accent color
- **Animated entrance**: Charts draw/fill in on first load (300-500ms)

### Recommended Charts for Claude Hub Dashboard

- **Task stats**: Sparkline trends over 7/30 days in stat cards
- **Activity**: Vertical timeline (you have this, it's perfect)
- **Memory**: Small bar chart of observation types by count
- **Retro**: Daily activity heatmap (GitHub-style contribution graph)

### Library
- Recharts (already common in React/Next.js ecosystem)
- Or: shadcn charts component (built on Recharts)

---

## 14. Scroll-Triggered Animations & Parallax

### What's Appropriate for Dashboards

**Important nuance**: Heavy parallax and scroll-triggered animations are winning awards on marketing/portfolio sites, NOT on productivity dashboards. For a tool like Claude Hub:

### What to USE:

- **Fade-in on scroll** for below-fold content sections (subtle, 300ms)
- **Staggered entry** when scrolling to a new section of cards
- **Sticky headers** that compress/change on scroll (e.g., project name stays visible)
- **Pull-to-refresh** animation on mobile

### What to AVOID:

- Parallax scrolling in data-heavy views (distracting, hurts productivity)
- Scroll-jacking (intercepting scroll behavior)
- Heavy GSAP timelines on dashboard pages
- Any animation that delays access to content

### Implementation

```js
// IntersectionObserver for scroll-triggered fade-in
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('animate-fade-up');
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
);
```

---

## 15. Specific Product Design Patterns Worth Stealing

### Linear (Award-Winning Issue Tracker)
- Ultra-compact sidebar (icon-only collapsed state)
- Keyboard-first everything (every action has a shortcut)
- Cmd+K command palette with fuzzy search
- Monochrome palette + single accent color
- Animated page transitions (subtle slide + fade)
- Real-time collaboration indicators

### Vercel Dashboard
- Bento-ish project grid on homepage
- Minimal chrome — content IS the interface
- Skeleton loading on every dynamic section
- Subtle glassmorphism on cards in dark mode
- Tab-based project detail views
- Log/build output with monospace font and color-coded lines

### Raycast
- Command palette as the ENTIRE interface
- Category-based result grouping with keyboard nav
- Instant preview panels
- Extension-based architecture reflected in UI sections

### Notion
- Block-based content editing (every element is a block)
- Slash command menu for content creation
- Toggle/accordion for progressive disclosure
- Database views (table, board, calendar, gallery, timeline)
- Breadcrumb navigation for deep hierarchies

### Arc Browser
- Space-based organization (multiple contexts)
- Floating sidebar that auto-hides
- Split view for multitasking
- Subtle animations on tab management

---

## Priority Recommendations for Claude Hub

Based on gap analysis between your current implementation and what's winning:

### High Priority (Maximum Impact)

1. **Bento grid dashboard layout** — Replace the current 5-column grid with a proper bento layout for the homepage. Biggest visual impact, aligns with #1 trend.

2. **Collapsible sidebar with icon-only mode** — Your sidebar is always expanded. Adding collapse with `Cmd+B` shortcut brings it to parity with Linear/Notion/Vercel.

3. **Upgrade GlobalSearch to command palette** — Move from sidebar-embedded search to centered Cmd+K modal using shadcn Command (cmdk). Add command actions, not just search.

4. **Skeleton loading pages** — Replace the spinner in `loading.tsx` with content-shaped skeletons. Add per-section skeletons for server component Suspense boundaries.

5. **Card hover micro-interactions** — Add subtle lift effect (translateY + shadow) to all interactive cards across the dashboard.

### Medium Priority (Polish)

6. **Glassmorphism card variant** — Create a `.glass-card` class with subtle backdrop-blur for feature cards on the dashboard, especially effective in dark mode.

7. **Sparkline charts in stat cards** — Add tiny trend visualizations inside the stat number display on the homepage.

8. **Staggered scroll-triggered animations** — Add IntersectionObserver-based fade-in for sections that load below the fold.

9. **Kanban improvements** — Add drag elevation effect, keyboard shortcuts, inline editing on task cards.

10. **Empty state refinement** — Audit all empty states across pages; add contextual guidance and clear CTAs.

### Lower Priority (Refinement)

11. **Fluid typography** — Replace fixed font sizes with `clamp()` for responsive scaling.

12. **Settings page restructure** — Group settings by concern, add inline descriptions, consider auto-save.

13. **Memory browser faceted filters** — Add chip-based filters for observation type, date range, project.

14. **Chart animations** — Add entrance animations to any data visualizations.

15. **Color palette fine-tuning** — Slightly increase dark mode border contrast, add gradient accent for primary CTAs.

---

## Sources

- [Awwwards Sites of the Day](https://www.awwwards.com/websites/sites_of_the_day/)
- [Awwwards 2025 Nominees](https://www.awwwards.com/websites/2025/)
- [Muzli: Dashboard Design Examples for 2026](https://muz.li/blog/best-dashboard-design-examples-inspirations-for-2026/)
- [Fuselab: Top Dashboard Design Trends 2025](https://fuselabcreative.com/top-dashboard-design-trends-2025/)
- [Midrocket: UI Design Trends 2026](https://midrocket.com/en/guides/ui-design-trends-2026/)
- [Tubik Studio: UI Design Trends 2026](https://blog.tubikstudio.com/ui-design-trends-2026/)
- [Tenet: 15 UI UX Design Trends 2026](https://www.wearetenet.com/blog/ui-ux-design-trends)
- [Sanjay Dey: 15 UI/UX Design Trends 2026](https://www.sanjaydey.com/ui-ux-design-trends-2026/)
- [UX Collective: Most Popular Design Trends 2026](https://uxdesign.cc/the-most-popular-experience-design-trends-of-2026-3ca85c8a3e3d)
- [Figma: Web Design Trends](https://www.figma.com/resource-library/web-design-trends/)
- [Contra: Glassmorphism & Neumorphism Trends 2025](https://contra.com/p/PYkeMOc7-design-trends-2025-glassmorphism-neumorphism-and-styles-you-need-to-know)
- [Navbar Gallery: Best Sidebar Designs 2026](https://www.navbar.gallery/blog/best-side-bar-navigation-menu-design-examples)
- [ALF Design: Sidebar Design for Web Apps 2026](https://www.alfdesigngroup.com/post/improve-your-sidebar-design-for-web-apps)
- [shadcn/ui Sidebar](https://ui.shadcn.com/docs/components/radix/sidebar)
- [Command Palette Interfaces — Philip Davis](https://philipcdavis.com/writing/command-palette-interfaces)
- [Maggie Appleton: Command K Bars](https://maggieappleton.com/command-bar)
- [shadcn Command](https://www.shadcn.io/ui/command)
- [OKLCH CSS Guide 2026](https://hexpickr.com/learn/oklch-css-guide)
- [OKLCH Ultimate Guide](https://oklch.org/posts/ultimate-oklch-guide)
- [UX Collective: OKLCH Explained for Designers](https://uxdesign.cc/oklch-explained-for-designers-dc6af4433611)
- [Tailwind OKLCH Colors](https://stevekinney.com/courses/tailwind/oklch-colors)
- [NN/g: Skeleton Screens](https://www.nngroup.com/articles/skeleton-screens/)
- [NN/g: Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- [IxDF: Progressive Disclosure (updated 2026)](https://ixdf.org/literature/topics/progressive-disclosure)
- [Motion: React Scroll Animations](https://motion.dev/docs/react-scroll-animations)
- [Loma Technology: Motion UI Trends 2026](https://lomatechnology.com/blog/motion-ui-trends-2026/2911)
- [Web Peak: CSS/JS Animation Trends 2026](https://webpeak.org/blog/css-js-animation-trends/)
- [Muzli: Best Free Variable Fonts 2026](https://muz.li/blog/best-free-variable-fonts-for-ui-and-web-design-2026/)
- [Infogram: Data Visualization Trends 2026](https://infogram.com/blog/10-trends-in-data-visualization-to-watch-in-2026/)
- [Luzmo: Data Visualization Trends](https://www.luzmo.com/blog/data-visualization-trends)
- [Linear Dashboards Changelog](https://linear.app/changelog/2025-07-24-dashboards)
- [Tailwind UI Bento Grids](https://tailwindcss.com/plus/ui-blocks/marketing/sections/bento-grids)
- [Bento Grid Gallery](https://bentogrids.com/)
- [Speckyboy: CSS Bento Grid Layouts](https://speckyboy.com/css-bento-grid-layouts/)
