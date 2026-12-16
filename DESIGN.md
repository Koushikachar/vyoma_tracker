---
name: Vyoma Route public site
colors: { route: "#2A1B8D", flame: "#FF7A00", sun: "#FFC107", ink: "#0B0F4A", mist: "#F5F7FF" }
typography: { display: Montserrat 700, body: Inter }
rounded: { field: 2rem, card: 1rem-1.5rem, control: 0.75rem-1rem }
---
# Design

Public pages only (home, features, pricing, integrations, about, contact, legal, 404, sign-in). The seller workspace and admin keep their own denser style.

## Colour
Whole regions are flat fields of one brand colour with rounded 2rem corners, edge to edge with a small gutter: sun, route, flame, ink. The page ground is mist (light) or near-navy (dark). Fields keep the same colour in both themes; the ground, body text and lines follow the theme tokens (`bg`, `fg`, `muted`, `line`, `card`).
Text on sun and flame is always ink, never white: white on orange fails contrast. Text on route and ink is white.

## Type
Montserrat 700 for headings, sentence case, balanced. Inter for everything else. No labels above headings, no gradient text. Prices and order data use tabular numbers.

## Components
- Main action: `flame` in the menu, `ink` on yellow and orange fields, `sun` on indigo. Height 3.5rem on pages. Second action: 2px ink outline.
- White product cards sit on colour fields with one soft, offset shadow. Every demo says "Sample data" or "examples".
- Lists are divided rows, not grids of icon cards. Side headings stick while their rows scroll (desktop).
- `PageHeader` (tone: sun, flame, route, ink) opens every page except home.

## Motion (components/MotionFX.tsx)
- `data-stack`: sticky panels that shrink back as the next slides over. Home only, desktop only.
- `data-draw` with `data-rider`: the route line that follows the scroll.
- `data-grow`: the film widens into place.
- `.hero-in`: first-screen content rises with CSS, without waiting for JavaScript.
- The film is a Remotion composition (components/marketing/FilmScene.tsx), loaded only when near the screen.
- With reduced motion, everything is shown at once and the film waits for a press.
