# DumbZone Design System (v1.1 — Launch Era: 2000)

## 1. Visual Direction
DumbZone is a warm, tactile, nostalgic pre-AI web toy box. It feels like a 2000s handheld toy, a classic pixel OS window, and a physical coloring book — NEVER a modern SaaS app. Every surface, control, backdrop, scrollbar, and line of copy must carry tactile 2000s personality ("Nostalgia Everywhere").

### Strict Negative Rules (NEVER DO THESE)
- NO glossy AI gradients, purple/indigo SaaS accents, or glassmorphism (`backdrop-blur`).
- NO soft diffused drop shadows (`shadow-md`, `shadow-lg`, `shadow-xl`). Only crisp hard offset shadows and classic OS inset bevels.
- NO modern corporate fonts (`Inter`, `Roboto`, `SF Pro`) and NO default system sans-serif leaking into buttons, labels, or dialogs.
- NO flat, unpatterned modern desk backgrounds or plain translucent modal overlays — always use pixel-dot + faint grid desk textures and pixel checkerboard dither backdrops.
- NO modern browser default blue focus rings — always use crisp retro dashed charcoal focus outlines (`--dz-border`).
- NO native browser dialogs (`window.confirm`, `window.alert`, `window.prompt`) — always build confirmations and prompts inside a `RetroWindow`.
- NO color wheels, opacity sliders, or complex layer panels.
- NO infinite scroll feeds, cluttered dashboards, or generic SaaS micro-copy (`"No items found"`, `"Saved successfully"`, `"Submit"`, `"Cancel"`).

## 2. Era CSS Variables (`[data-era="2000"]`)
All UI components MUST read from CSS custom properties attached to `html[data-era="2000"]` so `2010` can be swapped cleanly in Part 4.

```css
[data-era="2000"] {
  --dz-bg-desk: #E8DFC8;         /* Warm retro cream desk */
  --dz-bg-panel-inset: #DFD5BC;  /* Classic inset toolbar & status strip */
  --dz-bg-paper: #FFFDF5;        /* Coloring book paper */
  --dz-bg-paper-hover: #F5EEDB;  /* Tactile hover paper */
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
  --dz-bevel-light: rgba(255, 253, 245, 0.85);
  --dz-bevel-dark: rgba(31, 31, 31, 0.18);
  --dz-desk-pattern-dot: rgba(31, 31, 31, 0.11);
  --dz-desk-pattern-grid: rgba(31, 31, 31, 0.05);
  --dz-dither-dark: rgba(31, 31, 31, 0.72);
  --dz-dither-light: rgba(31, 31, 31, 0.34);
  --dz-radius-window: 4px;
  --dz-radius-btn: 6px;
  --dz-shadow-hard: 3px 3px 0px #1F1F1F;
  --dz-shadow-hard-sm: 2px 2px 0px #1F1F1F;
  --dz-shadow-inset-pressed: inset 2px 2px 0px rgba(31, 31, 31, 0.32), inset -1px -1px 0px rgba(255, 253, 245, 0.45);
}
```

## 3. Surfaces, Depth & Scrollbars
- **Desk Desktop (`.dz-desk-bg`)**: Combines `--dz-bg-desk` with a subtle retro pixel-dot matrix and faint 24px OS desktop grid using `--dz-desk-pattern-dot` and `--dz-desk-pattern-grid`.
- **Classic OS Bevel Depth**:
  - `RetroWindow` frames (`.dz-bevel-window`) use `2px solid var(--dz-border)`, `--dz-shadow-hard`, a light top/left inset bevel (`--dz-bevel-light`), and a subtle bottom/right shade (`--dz-bevel-dark`).
  - Toolbars, sketch strips, and status strips (`.dz-bevel-panel`) use `--dz-bg-panel-inset` (or `--dz-bg-paper`) with light top/left inset bevels.
- **Modal Backdrops (`.dz-dither-backdrop`)**: Classic 4×4 pixel checkerboard dither pattern (`--dz-dither-dark` / `--dz-dither-light`) with `image-rendering: pixelated` — never blurred glass.
- **Scrollbars**: Custom chunky retro scrollbars styled with `--dz-bg-panel-inset` tracks, `--dz-bg-desk` thumbs, and `--dz-border` borders.

## 4. Controls, Feedback & Status Strip
- **Universal Control Standard**: EVERY interactive element (buttons, sketch thumbnails, crayon swatches, S/M/L dot buttons, audio toggles, modal `×` close buttons, card actions) MUST have:
  - `2px solid var(--dz-border)`
  - Hard offset shadow + inset bevel at rest (`.dz-bevel-button`)
  - Physical press-down `:active` motion (`translate(2px, 2px)`)
  - Retro click SFX via `audioManager`
- **Selected / Active States**: Physical "pressed-in" state (`.dz-btn-pressed`) or crisp retro selection bracket/frame (`outline: 2px solid var(--dz-border)` with `outline-offset: 2px`) — never modern browser blue rings.
- **Dialogs**: All confirmations (e.g., Clear / Wipe Page) MUST use a `RetroWindow` modal over `.dz-dither-backdrop`.
- **Window Status Strip**: Primary `RetroWindow` frames include a thin classic OS bottom status strip:
  `ERA: 2000 · 0% AI · 100% HUMAN`.

## 5. Typography, Contrast & Brand Voice
- **Strict 3-Tier Font Hierarchy**:
  - `--font-pixel` (`Silkscreen`): ONLY for large display titles (`>= 20px`), such as the main `DUMBZONE` logo/heading and primary screen banner titles.
  - `--font-mono-ui` (`Space Mono`, Bold `700`, minimum `13px–14px`): ALL buttons, tabs, toolbar labels (`PAGES:`, `CRAYONS:`, `ROBO-CAT`, `PIXEL PET`, `POCKET BOY`, `CRAYON`, `FILL`, `ERASE`, `UNDO`, `CLEAR`, `PIN IT!`), badges, window titlebars, status bars, and modal UI text.
  - `--font-hand` (`Patrick Hand`, `16px–18px`): Human notes, descriptions, and taglines.
  - Set `body` to `font-hand` and `button, input, select, textarea { font-family: inherit; }` so system sans-serif never leaks.
- **Button Contrast Text Shadow**:
  - On bright colored buttons with light text (`primary` orange, `danger` red, `ok` green) and dark blue titlebars, apply `text-shadow: 1px 1px 0px #1F1F1F` (`.dz-text-shadow`) so white text stays razor-sharp.
- **Core Brand Copy**:
  - TopBar & Intro tagline under `DUMBZONE [2000]`: `"Where we're all dumb together."`
  - Coloring note strip: `"No right. No wrong. Just follow your instinct."`
- **Warm Nostalgic Micro-Copy**:
  - Prefer playful physical desk metaphors over corporate SaaS labels:
    - `"Nothing pinned yet. Go mess up a page."` (instead of `"No items found"`)
    - `"Pinned to Desk!"` (instead of `"Saved successfully"`)
    - `"Pin It!"` (instead of `"Save"` / `"Submit"`)
    - `"Back to Desk"` (instead of `"Close"` / `"Cancel"`)

## 6. Navigation & Route Map
- `/` — Classic Retro Intro Title Screen (`DUMBZONE.EXE` with `PLAY`, `YOUR BOARD`, `OPTIONS`, `EXIT` → `POWER OFF` CRT standby).
- `/play` — Floating 3-Box Game Select Hub (`THE LAZY GAME`, `COLORING BOOK`, `PAPER TOSS` — ordered `3-1-2`, all 3 slots active).
- `/play/coloring` — Dedicated Blank Coloring Book route (`COLORING_BOOK.EXE` with `◄ GAMES` back navigation, `OPTIONS`, and `PINNED (N)`).
- `/play/paper-toss` — Dedicated Desk Trashketball route (`PAPER_TOSS.EXE` with `◄ GAMES`, `OPTIONS`, `PINNED (N)`, and Unfolded Paper keepsakes).
- `/play/lazy-game` — Dedicated Sticky Hand Reach route (`LAZY_GAME.EXE` with `◄ GAMES`, `OPTIONS`, `PINNED (N)`, and Couch Potato Trophy Tickets).
- `/board` — 2000s Wall + Corkboard Vision Board (`YOUR_BOARD.EXE` with side posters, up to 10 draggable/overlapping/resizable memories, `MY MEMORIES` tray, and `EXPORT PNG`).

