# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Moviegoers in Indonesia (`id-ID` / region `ID`) booking cinema tickets online from desktop or mobile browsers.
- **Situation & job:** When choosing seats for a movie showtime, conventional 2D seat charts make it hard to judge whether a seat is too close, too far off-axis, or forces an uncomfortable upward neck angle. Users want to browse *Now Playing* / *Upcoming* films, inspect realistic seat views before committing, pick comfortable seats quickly, and complete ticket booking without seat conflicts.

## Product Purpose

**Nontonin** is an interactive 3D WebGL cinema ticket booking web application that lets moviegoers:

1. Browse *Now Playing* and *Upcoming* movies (via TMDB API) with synopses, ratings, durations, genres, trailers, and available studio showtimes (via Supabase).
2. Preview a realistic **First-Person Seat POV** from any seat in the 3D auditorium facing a cinema screen playing a movie trailer (with an emissive screen fallback).
3. See an instant mathematical **viewing-comfort score (0–100)** and tier (`Sweet Spot`, `Nyaman`, `Cukup`, `Kurang Ideal`) computed from horizontal FOV (40%), upper-screen vertical viewing angle (35%), and off-axis angle (25%), plus a one-click **"Pilihkan Kursi Terbaik"** recommender.
4. Select seats through a bidirectionally synchronized **2D Seat Map + 3D Viewport hybrid interface** with real-time seat status updates and atomic anti-double-booking protection.

Success means smooth 3D frame rates (`>= 60 FPS` desktop, `>= 30 FPS` mobile), `0%` double-booking incidents, and `< 500 ms` real-time seat status synchronization across concurrent users.

## Positioning

Unlike conventional 2D cinema seat-grid booking sites, Nontonin combines an interactive 3D eye-level Seat POV inside the actual studio geometry, live mathematical viewing-comfort scoring with one-click best-seat recommendation, and atomic PostgreSQL seat locking with real-time visual feedback in both 2D and 3D views.

## Operating Context

- **Core user flow:** Movie Catalog (`HomePage`: Now Playing & Upcoming) → Movie Detail & Showtime Picker (`MovieDetailPage`) → Hybrid 3D Seat POV & 2D Seat Map Selection (`SeatSelectionPage`) → 10-minute Atomic Seat Lock & Checkout (`CheckoutPage`) → Payment Confirmation & E-Ticket QR.
- **Responsive operating modes:**
  - Desktop (`>= 1024px`): Split-screen layout pairing the 3D auditorium viewport and 2D seat grid side by side.
  - Mobile: 3D viewport with a slide-up bottom seat drawer that auto-closes when a seat is selected.
- **Domain terminology & entities:**
  - Studio types: `REGULAR`, `PREMIERE`, `IMAX`, `DOLBY`.
  - Seat types: `REGULAR`, `VIP`, `SWEETBOX`, `WHEELCHAIR`.
  - Seat statuses: `AVAILABLE`, `LOCKED`, `BOOKED`, `EXPIRED`, `RELEASED`.
  - Camera modes: `OVERVIEW` and `POV` (eye height `pos_y + eye_offset_y`, `0.15 m` forward of backrest, clamped rotation `±45°` horizontal and `±25°` vertical).
  - Comfort tiers: `Sweet Spot`, `Nyaman`, `Cukup`, `Kurang Ideal`.

## Capabilities and Constraints

- **Frontend architecture (per PRD & workspace):**
  - React 19 + Vite (`react`, `three`, `@react-three/fiber`, `@animate-ui/react`, `motion` already installed); PRD additionally targets `@react-three/drei`, Zustand (`useAuthStore`, `useCinemaStore`, `useBookingStore`), Tailwind CSS, and TypeScript.
  - All 3D seats must render in a single draw call using `THREE.InstancedMesh`; low-poly chair `.glb` budget is `<= 500–800` triangles per seat.
  - Inside R3F `useFrame` (60 FPS), read Zustand state via `getState()` or refs — never subscribe via hooks that trigger React re-renders.
  - Real-time seat status updates animate with a 3D scale pulse and smooth color lerp; if another user claims a locally selected seat, remove it from the local cart and show a conflict toast.
- **Backend & external data (per PRD):**
  - **Supabase:** PostgreSQL schema (`studios`, `seats`, `movies`, `showtimes`, `bookings`, `booking_seats`), Row Level Security (RLS) on all tables, atomic `lock_seats` RPC + partial unique index `uq_active_showtime_seat` (`WHERE status IN ('LOCKED', 'BOOKED')`), 10-minute lock timeout with `pg_cron` expiry, Supabase Realtime on `booking_seats`, Supabase Auth (Email/Password & Google OAuth), and `payment-webhook` Edge Function.
  - **TMDB API v3:** `now_playing`, `upcoming`, and `movie/{id}?append_to_response=videos,credits` localized for `language=id-ID&region=ID`.
- **Security constraint:** TMDB and Supabase keys/tokens must live exclusively in gitignored `.env.local` (and be proxied via Supabase Edge Functions in production) — never committed to source control or documentation.
- **Explicitly undecided facts:**
  - Whether to migrate the current JavaScript (`.jsx`) Vite starter to TypeScript (`.tsx`) as specified in the PRD.
  - Payment gateway provider for checkout/webhook integration.
  - Whether Supabase backend credentials are already provisioned or Phase 1–2 will start with local seed/mock showtime data alongside live TMDB data.
  - Availability of custom `public/models/cinema-seat.glb` and `public/videos/default-trailer.mp4` assets versus procedural/fallback geometry and screen material initially.

## Brand Commitments

- **Product name:** **Nontonin** (workspace & app title; supersedes the PRD template's working title *CineView 3D*).
- **Logo asset:** `public/logo.png` (user-supplied golden metallic arch/horned mascot mark).
- **Binding visual constraint (user-specified):** Application theme must match the colors of the Nontonin logo (`public/logo.png`).
- **Primary language:** Indonesian (`id-ID`) for user-facing UI and TMDB movie metadata.

## Evidence on Hand

- **PRD specification:** User-provided PRD (`prd_website_bioskop_3d_react_zustand_supabase_tmdb.md`) defining full user flows, 3D Seat POV mechanics, comfort score formula, PostgreSQL schema, folder architecture, Zustand stores, and NFRs.
- **Brand logo:** Saved in workspace at `public/logo.png`.
- **TMDB API access:** User confirmed valid TMDB API v3 Read Access Token & API Key are on hand (to be placed locally in `.env.local`; intentionally omitted from committed files).
- **Absences (must not be fabricated):** No real cinema chain partnerships, customer testimonials, press logos, live Supabase project URL/anon key in repo yet, custom `.glb` cinema chair mesh, or fallback trailer `.mp4` video file on disk yet.

## Product Principles

1. **Spatial truth over guesswork:** Every seat choice pairs realistic 3D eye-level perspective with transparent mathematical viewing-angle metrics so moviegoers never buy blind.
2. **Fast hybrid control:** The 2D seat grid and 3D POV viewport stay bidirectionally synchronized so users can jump between rapid overview picking and detailed POV inspection on both desktop and mobile.
3. **Honest real-time availability:** Seat locking is enforced atomically at the database layer and reflected live, with immediate, unambiguous conflict feedback when another buyer claims a seat first.
4. **Performance and accessibility as baseline:** Single-draw-call instanced 3D rendering, zero-rerender animation loops, reduced-motion respect, and full 2D seat ARIA semantics are core requirements, never afterthoughts.

## Accessibility & Inclusion

- Respect `prefers-reduced-motion` (disable 3D scale-pulse and non-essential motion animations when enabled in OS settings).
- Provide complete, descriptive `aria-label` attributes on every 2D seat button (seat code, category, availability status, and price).
- Support `WHEELCHAIR` accessible seat types in studio seat layouts and selection flows.
