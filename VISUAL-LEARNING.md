# Visual Learning System

**Linux for Cloud & DevOps** pairs conceptual explanations with diagrams and interactive simulations so learners build accurate mental models of Linux internals before running commands on live systems.

---

## Components of the Visual System

1. **Concept-Specific Module Diagrams (`assets/diagrams/`)**
   - 18 original architectural, lifecycle, hierarchy, and diagnostic SVG diagrams (`01-visual.svg`–`18-visual.svg`).
   - Scalable at all viewport sizes, offline-safe (zero external dependencies), and accessible (`role="img"`, `aria-labelledby`, `<title>`, `<desc>`).
2. **Overview Illustrations (`assets/illustrations/`)**
   - Curriculum progression overview and Cloud/Container stack visual references.
3. **Annotated Terminal Anatomy (`assets/terminal/`)**
   - Explicitly labeled illustrative terminal field breakdowns highlighting inode, memory, and socket output columns.
4. **Embedded Mermaid Diagrams**
   - Sequence diagrams, state machines, and decision flows inside module Markdown files.
5. **Offline Interactive Platform (`interactive/index.html`)**
   - Semantic HTML5, responsive CSS3, and vanilla JavaScript running locally (`file://` or HTTP) without accounts, tracking, or backends.

---

## Visual Conventions

- **Consistent color encoding:** Clean neutral surfaces (`#f8fafc` / `#0f172a`), technical blue (`#1d4ed8` / `#38bdf8`) for normal execution/control flow, emerald (`#059669`) for permitted/healthy paths, amber (`#d97706`) for boundaries/warnings, and crimson (`#dc2626`) for denied/destructive/failure states.
- **No color-only meaning:** Every state, permission bit, and decision branch pairs color with explicit text labels, symbols, or directional arrows.
- **Accessibility:** Target WCAG 2.2 AA contrast, full keyboard navigation, visible `:focus-visible` outlines, `prefers-reduced-motion` support, and `aria-live` updates for dynamic outputs.

See [`VISUAL-INDEX.md`](VISUAL-INDEX.md) for the complete asset catalog.
