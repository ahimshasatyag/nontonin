---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["src/features/movies/pages/HomePage.tsx"]
---

# Surface Brief: Nontonin Web App

- **Target:** `index.html`, `src/features/movies/pages/HomePage.tsx`
- **Visitor mode:** Operate
- **Build path:** code-led (world: `light-shadow-caustics-indoor-weather-sun`, `seed:b2c5a7d5e26e75c3`)
- **Audience & job:** Indonesian moviegoers (`id-ID`, region `ID`) opening Nontonin to directly browse *Sedang Tayang* / *Segera Hadir* schedules, filter by date and studio, inspect film details, and enter the synchronized 3D Seat-POV + 2D seat selection workspace without any landing-page marketing hero.
- **Proof & real data:** Live TMDB API v3 (`now_playing`, `upcoming`, details/videos/credits in `id-ID`) paired with structured local studio/showtime schedules (`REGULAR`, `PREMIERE`, `IMAX`, `DOLBY`) and interactive Three.js / React Three Fiber `InstancedMesh` 3D auditorium preview + client-side Seat-POV comfort math.
- **Constraints:** Zero landing-page hero or promotional copy; preserve Golden Projection-Sun palette (`#ffc24a`, `#e5a32b`, `#12100c`, `#1b1812`, `#f4efe4`) and sharp `0px` architectural framing; preserve full-color TMDB posters; honor `prefers-reduced-motion`; keep TMDB credentials in gitignored `.env.local`.

## Direction contract

- **THESIS:** Nontonin opens straight into a working Indonesian cinema booking application (no marketing hero, no tagline pitch), pairing immediate live TMDB poster + showtime selection with a full split-screen 3D Seat-POV & 2D seat-map workspace.
- **OWN-WORLD:** Golden Projection-Sun palette and sharp architectural density adapted for Operate mode: deep matte obsidian ground (`#12100c`), elevated charcoal panels (`#1b1812`), hairline borders (`#332b1c`), alabaster ink (`#f4efe4`), and Sun Amber / Mirror Sun (`#ffc24a` / `#ffd55a`) reserved strictly for the golden top projection rail, active navigation/filter tabs, selected seats, primary actions, and Sweet Spot telemetry; `Barlow Condensed` for compact movie/screen titles and `Archivo` with tabular figures for all controls, times, prices, and angles.
- **STORY:** A moviegoer lands immediately on today's films and showtimes, filters by date/studio/search in one click, inspects a film's details or clicks any showtime to jump straight into the split-screen 3D Seat POV + 2D seat grid, tests viewing angles or clicks "Pilihkan Kursi Terbaik", and locks seats for a simulated 10-minute checkout hold.
- **FIRST VIEWPORT:** Compact 60px top app bar (Nontonin crest + wordmark, `Sedang Tayang` / `Segera Hadir` / `Pilih Kursi 3D` view tabs, inline search input, live seat-cart indicator) over a 48px date/studio/sort filter bar, immediately exposing the live full-color TMDB movie poster grid with direct clickable showtime buttons above the fold on both 1440x900 desktop and 390x844 mobile.
- **FORM:** Golden Projection-Sun Hall (`light-shadow-caustics-indoor-weather-sun`) applied in Operate mode, `seed:b2c5a7d5e26e75c3`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
