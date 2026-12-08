---
name: Nontonin
description: Golden Projection-Sun Hall design system for an interactive 3D Seat-POV cinema booking web app.
world: "light-shadow-caustics-indoor-weather-sun"
colors:
  sun-core: "#fff6c4"
  sun-amber: "#ffc24a"
  haze-amber: "#e5a32b"
  deep-amber: "#c88a1e"
  dusk-amber: "#9a6a12"
  ground-amber: "#6e4a0d"
  mirror-sun: "#ffd55a"
  silhouette-ink: "#0b0b0b"
  obsidian-ground: "#12100c"
  obsidian-surface: "#1b1812"
  obsidian-line: "#332b1c"
  obsidian-thumb: "#3b301c"
  alabaster-ink: "#f4efe4"
  alabaster-muted: "#c2b8a3"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "5.75rem"
    fontWeight: 800
    lineHeight: 0.88
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1.0
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Archivo, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Archivo, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.08em"
  nav:
    fontFamily: "Archivo, system-ui, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.08em"
  caption:
    fontFamily: "Archivo, system-ui, -apple-system, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.06em"
  seat-cell:
    fontFamily: "Archivo, system-ui, -apple-system, sans-serif"
    fontSize: "10px"
    fontWeight: 700
    lineHeight: 1.0
    letterSpacing: "0em"
  seat-cell-mobile:
    fontFamily: "Archivo, system-ui, -apple-system, sans-serif"
    fontSize: "9px"
    fontWeight: 700
    lineHeight: 1.0
    letterSpacing: "0em"
rounded:
  none: "0px"
  seat: "2px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  section: "80px"
components:
  button-primary-on-amber:
    backgroundColor: "{colors.silhouette-ink}"
    textColor: "{colors.mirror-sun}"
    rounded: "{rounded.none}"
    padding: "14px 24px"
  button-primary-on-dark:
    backgroundColor: "{colors.sun-amber}"
    textColor: "{colors.silhouette-ink}"
    rounded: "{rounded.none}"
    padding: "10px 24px"
  button-secondary-on-amber:
    backgroundColor: "transparent"
    textColor: "{colors.silhouette-ink}"
    rounded: "{rounded.none}"
    padding: "14px 24px"
  card-catalog:
    backgroundColor: "{colors.obsidian-surface}"
    textColor: "{colors.alabaster-ink}"
    rounded: "{rounded.none}"
    padding: "12px"
  input-search:
    backgroundColor: "{colors.obsidian-surface}"
    textColor: "{colors.alabaster-ink}"
    rounded: "{rounded.none}"
    padding: "10px 14px"
  tab-studio-active:
    backgroundColor: "{colors.sun-amber}"
    textColor: "{colors.silhouette-ink}"
    rounded: "{rounded.none}"
    padding: "8px 16px"
---

# Design System: Nontonin

## Overview

**Creative North Star: "The Golden Projection Hall"**

Nontonin's visual system translates the metallic gold identity of the Nontonin crest (`public/logo.png`) into an architectural cinema space split cleanly along a horizon line. Above the horizon sits the projection hall itself: luminous amber light, a mirrored ceiling contact seam, and full-width silhouetted auditorium seating framing bold silhouette-black typography. Below the horizon, the room settles into deep matte obsidian so full-color movie posters from TMDB and the live 3D Seat-POV auditorium carry the eye without chromatic competition.

Every surface stays structurally honest and angular. Sharp zero-radius edges, hairline dividers, smooth exponential ease-out reveal motion, and strict tabular figures replace generic rounded streaming carousels, decorative glows, and pill-badge clutter.

**Key Characteristics:**
- Warm metallic amber-gold hall polarity above the horizon paired with deep matte obsidian below it.
- Self-hosted condensed display typography (`Barlow Condensed`) matched with clean neo-grotesque UI copy (`Archivo`) and tabular figures for all showtimes, prices, and viewing angles.
- Untouched full-color movie posters framed inside crisp hairline containers with smooth GPU reveal animations honoring `prefers-reduced-motion`.
- Single-draw-call 3D auditorium perspective (`InstancedMesh`) synchronized bidirectionally with an accessible 2D seat grid.

## Colors

A disciplined two-polarity cinema palette anchored to Nontonin's gold crest and dark auditorium interior, avoiding generic cool blue-black slates and synthetic neon gradients.

### Primary
- **Sun Amber** (`#ffc24a`): Primary interactive highlight on dark obsidian grounds (active studio tabs, primary dark-surface CTAs, selected 2D/3D seats, and Sweet Spot badges).
- **Mirror Sun** (`#ffd55a`): High-luminance gold ink on silhouette-black primary hero buttons, focus rings, and active POV seat highlights.
- **Haze Amber** (`#e5a32b`): Atmospheric hall midtone and secondary amber metadata accent on dark grounds (TMDB scores, release dates, active HUD hints).
- **Deep Amber** (`#c88a1e`): Hover border emphasis on catalog cards and interactive showtime tiles.
- **Dusk Amber** (`#9a6a12`): Alert borders and deeper projection-hall shading.
- **Ground Amber** (`#6e4a0d`): Locked-seat markers and HUD frame hairlines.

### Neutral
- **Silhouette Ink** (`#0b0b0b`): Primary display/body ink, structural hairlines, and solid primary button fill inside the golden projection hall.
- **Obsidian Ground** (`#12100c`): Base canvas below the horizon rule and studio filter rail background.
- **Obsidian Surface** (`#1b1812`): Elevated catalog cards, search fields, 2D seat map panel, and detail drawer containers.
- **Obsidian Line** (`#332b1c`): Hairline section dividers and resting card borders.
- **Alabaster Ink** (`#f4efe4`): High-contrast primary copy and movie titles on dark obsidian surfaces.
- **Alabaster Muted** (`#c2b8a3`): Secondary metadata, descriptions, and form labels on dark surfaces (maintaining >= 4.5:1 contrast).

### Named Rules
**The Horizon Polarity Rule.** Warm amber-gold owns the opening hall ground with Silhouette Ink foregrounds; everything below the studio horizon rail stays on deep matte obsidian so TMDB film posters always display in true un-tinted color.

**The Single-Accent Discipline Rule.** Sun Amber (`#ffc24a`) marks active selections, primary actions, and Sweet Spot callouts only. Never tint body paragraphs or fill every card surface with gold.

## Typography

**Display Font:** `Barlow Condensed` (fallback: `Arial Narrow, sans-serif`, self-hosted in `public/fonts/`)
**Body Font:** `Archivo` (fallback: `system-ui, -apple-system, sans-serif`, self-hosted in `public/fonts/`)

**Character:** Heavy uppercase condensed display headlines echo cinema marquees and projection-booth signage, balanced by `Archivo`'s neutral legibility and strict tabular numerals across every showtime, Rupiah price, HFOV degree, and comfort score.

### Named Rules
**The Headline-First Rule.** Never place an eyebrow or kicker label above a heading. Metadata always sits beneath the heading or at the card base.

## Layout

Content lives inside a centered `1380px` max-width container with `20px` horizontal padding on mobile expanding to `40px` on desktop, structured as a multi-page cinema booking application across five dedicated views:
1. **Home (`/`)**: Full-bleed Golden Projection-Sun Hall opening container with asymmetric 6/6 split (display thesis + CTAs left, two featured screening cards right), full-width obsidian studio filter rail with sliding active indicator, *Sedang Tayang* editorial spotlight + 4-column desktop / 2-column mobile poster grid, *Jadwal per Lokasi Bioskop* interactive venue schedule board, *Perbandingan Kelas Studio* 4-column architectural spec strip, and a 4-card *Segera Hadir* preview rail linking to `/segera-hadir`.
2. **Segera Hadir (`/segera-hadir`)**: Dedicated upcoming-releases page with search, dynamic TMDB genre filters, next-release spotlight, chronological poster grid, and local browser *Pengingat Tersimpan* bookmarking.
3. **Studio & Lokasi Bioskop (`/studio`)**: City-filtered cinema venues (`Nontonin Grand Indonesia`, `Nontonin Senayan City`, `Nontonin Pondok Indah`, `Nontonin Paris Van Java`), studio room specs (screen size, capacity, base price), and active movies playing at each venue.
4. **Film Detail (`/film/:id`)**: Dedicated film detail page with full-bleed TMDB backdrop, untouched full-color poster, runtime, genres, synopsis, cast, YouTube trailer trigger, and showtimes grouped by cinema venue and studio class.
5. **Pilih Kursi 3D (`/kursi/:movieId/:showtimeId`)**: Interactive 3D Seat-POV stage using a 7/5 desktop split (3D WebGL auditorium left, synchronized 2D 12-column seat grid right, fitting all 12 columns at `390px` mobile) plus venue showtime switcher and 10-minute simulated seat lock summary.

## Elevation & Depth

Flat architectural panels separated by tonal layering (`#12100c` -> `#1b1812`) and `1px–1.5px` hairlines. Depth lives inside the opening projection-sun radial light, the mirrored ceiling contact seam, and the Three.js 3D auditorium lighting.

### Named Rules
**The Flat-By-Default Rule.** Cards, buttons, and inputs carry zero drop shadow at rest; interactive affordance communicates via crisp border shifts and tonal inversion.

## Shapes

Sharp architectural geometry (`0px` border radius) governs all buttons, inputs, cards, tabs, and overlays.

## Components

- **Buttons:** Sharp `0px` frame; solid `#0b0b0b` with `#ffd55a` on amber hall, solid `#ffc24a` with `#0b0b0b` on obsidian, paired with right-aligned directional arrows (`→`) in the hall.
- **Scroll-Reactive Navigation (`StickyNavbar.tsx`) & Horizon Rail:** Fixed navbar (`Sedang Tayang`, `Segera Hadir`, `Studio`, `Cari Film`) floats cleanly in Silhouette Ink over the golden hall at `scrollY <= 36` and transitions smoothly on scroll (or on dark pages) into a compact obsidian bar (`rgba(18,16,12,0.94)`, `backdrop-blur-md`, gold bottom border, spring scroll-progress bar, `layoutId` active indicator). The obsidian studio rail slides its active `#ffc24a` fill via `motion/react` `layoutId`.
- **Reveal Motion (`src/components/motion/Reveal.tsx`):** `ApertureReveal` clip-path on page `<h1>` headlines, `Reveal` & `RevealItem` capped stagger on catalog/studio/upcoming cards, and `AnimatePresence` transitions between routes, all respecting `useReducedMotion()`.
- **3D Seat-POV & 2D Map (`CinemaPovDemo.tsx`):** Single-draw-call `InstancedMesh` sculpted chairs, tiered risers, warm aisle lights, side acoustic wall sconces, framed 2.39:1 canvas-textured screen, synchronized 2D seat map with full `aria-label`s, and live HFOV/elevation/off-axis comfort scoring.

## Do's and Don'ts

### Do:
- **Do** preserve full-color TMDB movie posters untouched on `#12100c` / `#1b1812` obsidian surfaces below the horizon rail.
- **Do** use `tabular-nums` on every showtime, Rupiah price, rating, HFOV angle, and Sweet Spot score.
- **Do** honor `prefers-reduced-motion` across `motion/react`, CSS transitions, and Three.js `useFrame` loops.

### Don't:
- **Don't** place eyebrows, kickers, or decorative sequence numbers above headings or inside nav menus.
- **Don't** introduce blue-purple gradients, pill-shaped buttons/badges, soft floating card shadows, or decorative emojis.
- **Don't** tint movie posters yellow or fabricate cinema partnerships or metrics.
