# DumbZone Design System (v1 — Launch Era: 2000)

## 1. Visual Direction
DumbZone is a warm, tactile, nostalgic pre-AI web toy box. It feels like a 2000s handheld toy, a classic pixel OS window, and a physical coloring book — NEVER a modern SaaS app.

### Strict Negative Rules (NEVER DO THESE)
- NO glossy AI gradients, purple/indigo SaaS accents, or glassmorphism (`backdrop-blur`).
- NO soft diffused drop shadows (`shadow-md`, `shadow-lg`). Only crisp hard offset shadows.
- NO modern corporate fonts (`Inter`, `Roboto`, `SF Pro`).
- NO color wheels, opacity sliders, or complex layer panels.
- NO infinite scroll feeds or cluttered dashboards.

## 2. Era CSS Variables (`[data-era="2000"]`)
All UI components MUST read from CSS custom properties attached to `html[data-era="2000"]` so `2010` can be swapped cleanly in Part 4.

```css
[data-era="2000"] {
  --dz-bg-desk: #E8DFC8;         /* Warm retro cream desk */
  --dz-bg-paper: #FFFDF5;        /* Coloring book paper */
  --dz-bg-lcd: #C6CFA6;          /* Classic olive handheld LCD */
  --dz-bg-titlebar: #3B5B8A;     /* Classic retro OS title bar blue */
  --dz-text-main: #1F1F1F;       /* Charcoal ink */
  --dz-text-muted: #5C584D;
  --dz-text-on-dark: #FFFDF5;
  --dz-border: #1F1F1F;
  --dz-accent-play: #F26430;     /* Chunky toy orange */
  --dz-accent-ok: #4CAF50;       /* Toy green */
  --dz-accent-warn: #F4C430;     /* Retro yellow */
  --dz-accent-danger: #E04F4F;   /* Retro red */
  --dz-radius-window: 4px;
  --dz-radius-btn: 6px;
  --dz-shadow-hard: 3px 3px 0px #1F1F1F;
  --dz-shadow-hard-sm: 2px 2px 0px #1F1F1F;
}