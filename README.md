# Daily Balance

A calm, private, offline-first daily life balance tracker and AI coach built as a responsive Progressive Web App (PWA).

Log a full day in under two minutes across **Food**, **Sleep**, **Screen Time**, **Movement / Gym**, **Money**, **Mind**, and **Work** — all stored locally on your device in IndexedDB with zero backend required.

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Offline--first-2DD4BF)

---

## Screenshots

### Desktop (`1440×900`)

| AMOLED Night Sky (Teal) | Clean White (Violet) |
| --- | --- |
| ![Desktop Today AMOLED](docs/screenshots/desktop-today-amoled.png) | ![Desktop Today Light](docs/screenshots/desktop-today-light.png) |

| Calendar & Month Snapshot | Weekly / Monthly Trends |
| --- | --- |
| ![Desktop Calendar AMOLED](docs/screenshots/desktop-calendar-amoled.png) | ![Desktop Charts AMOLED](docs/screenshots/desktop-charts-amoled.png) |

| Settings & Accent Customization | AI Coach Floating Drawer |
| --- | --- |
| ![Desktop Settings Violet](docs/screenshots/desktop-settings-violet.png) | ![Desktop Coach Violet](docs/screenshots/desktop-coach-violet.png) |

### Mobile (`390×844`)

| AMOLED Night Sky | Clean White |
| --- | --- |
| ![Mobile Today AMOLED](docs/screenshots/mobile-today-amoled.png) | ![Mobile Today Light](docs/screenshots/mobile-today-light.png) |

---

## Features

- **Fast Daily Logging (< 2 min)** across 7 compact bento-grid cards:
  - **Food**: plain-text meal input (e.g., `"2 dosas, sambar, 1 tea"`), instant offline heuristic estimator for Indian & everyday meals, optional Gemini refinement, editable calories/protein before & after adding, honest `estimated` / `ai` / `manual` badges.
  - **Sleep**: bedtime & wake time with automatic midnight-crossing duration calculation and 1–5 quality scale.
  - **Screen Time**: total phone & social media hours with modern steppers, sliders, and goal progress.
  - **Movement / Gym**: guilt-free **Rest day** toggle, quick duration presets, workout type chips, and custom labels.
  - **Money**: `₹` expense logging with non-overlapping flex prefix, quick `+₹50 / +₹100 / +₹250 / +₹500` chips, categories (`food`, `travel`, `bills`, `shopping`, `other`), and daily budget progress.
  - **Mind**: 1–5 scales for mood, stress, and energy plus a short reflection note.
  - **Work**: hours worked/studied with steppers, presets, and gentle overwork tapering.
- **Themes, Accents & Live Ambient Sky**:
  - Pure black **AMOLED (`#000000`)** theme with a delicate twinkling starfield, faint nebula mist, and occasional shooting stars behind subtle frosted glass cards.
  - **Clean White** theme with soft daylight mist orbs.
  - **6 customizable accent colors**: Teal, Indigo, Violet, Coral, Emerald, and Amber — applied live across the entire app and persisted before first paint.
  - Toggleable **minimal weather-pattern-like category effects** (rising steam for Food, kinetic pulse arcs for Gym, star dust for Sleep, horizon waves for Screen Time, shimmer motes for Money, aurora breeze for Mind, focus bars for Work). Respects `prefers-reduced-motion`.
  - Responsive **desktop web-app layout** (`max-w-[1440px]` with top glass navigation & right-side Coach drawer) and **mobile PWA layout** (floating bottom nav, `≥44px` touch targets, safe-area insets).
- **Modern Number Steppers**: clean pill `− / +` controls with tabular numerals, direct input, keyboard arrow support, and hidden native number spinners.
- **Calendar & Trend Charts**:
  - Interactive color-coded monthly score calendar with a Month Snapshot sidebar (average score, logged days, best day, active/rest workouts).
  - Tap any day to open a bottom-sheet/modal editor with its full 7-area breakdown and live auto-save.
  - **Recharts** 2-column trend dashboard with **Weekly (7d)** / **Monthly (30d)** toggle (Balance Score, Sleep & Screen Time, Mood/Energy/Stress, Daily Spending vs budget, and Movement/Rest days).
- **AI Coach (Bring Your Own Gemini Key + Offline Fallback)**:
  - Configurable Gemini model (default `gemini-2.5-flash`) with API key stored locally in IndexedDB and sent strictly via the `x-goog-api-key` header (never in the URL query string).
  - Quick prompts: **Morning plan**, **Evening review**, and **What next?**.
  - **Confirm before logging**: natural chat phrases like `"spent 250 on lunch"`, `"ate 2 dosas and chai"`, `"worked out 45 min strength"`, or `"rest day"` produce an inline confirmation card before writing to your log.
  - Warm, honest **rule-based offline fallback** when offline or without an API key, plus compassionate guidance and helpline pointers (e.g., Tele-MANAS `14416` / iCall) when someone expresses distress.
- **Reminders & In-App Nudges**:
  - Missing-entries, bedtime (midnight-wrap safe), screen-limit, and break-interval reminders with dismissible in-app nudge banners and optional browser notifications.
- **Sample Data & Safe Backups**:
  - Seeds 21 realistic days of Indian meals & `₹` expenses on first launch (clearable in two steps while preserving your theme, goals, reminders, and API key).
  - Validated **JSON export/import** — your Gemini API key is **excluded from exports by default** unless you explicitly opt in.

---

## How the Daily Balance Score Is Calculated

Each logged day is scored from **0–100** across 7 weighted areas:

| Area | Weight | Guiding Rule |
| --- | --- | --- |
| **Sleep** | 20% | Duration vs goal (70%) + sleep quality 1–5 (30%) |
| **Mind** | 20% | Mood (40%) + low stress (35%) + energy (25%) |
| **Food** | 15% | Balanced calories near target (under-eating is not rewarded) + protein |
| **Gym / Movement** | 15% | Workout minutes; intentional **rest days** receive calm positive credit (~80+) |
| **Screen Time** | 10% | Total phone hours (60%) + social media hours (40%) vs limits |
| **Work** | 10% | Sweet spot within work limit; gently tapers above limit (no burnout bonus) |
| **Money** | 10% | Daily spending compared to daily budget |
| **Total** | **100%** | Automatically normalized over whichever areas are logged that day |

- **Partial-day normalization**: if you log only 3 of 7 areas, your score is normalized across those 3 areas and labeled clearly as *"Based on 3 of 7 areas"*.
- **Calendar tiers**: **Great** (`80+`), **Good** (`65–79`), **Okay** (`45–64`), **Needs care** (`<45`), **Empty** (no data).

---

## Quick Start

**Prerequisite:** Node.js `20+` (or `22 LTS` recommended) and npm.

```bash
# 1. Install dependencies
npm install

# 2. Start local dev server
npm run dev

# 3. Run unit & component tests
npm run test

# 4. Type-check
npm run typecheck

# 5. Build production PWA bundle
npm run build

# 6. Preview the production build locally
npm run preview
```

---

## Privacy & Offline Limitations

- **100% client-side storage**: all daily logs, settings, coach chat history, and your optional Gemini API key live solely in **IndexedDB** inside your browser on your device. There is no backend server, account, or telemetry.
- **Direct Gemini calls**: if you add a Gemini API key in Settings, requests go directly from your browser to `https://generativelanguage.googleapis.com` using the `x-goog-api-key` header. Workbox explicitly marks Gemini requests as `NetworkOnly` so API responses are never cached.
- **What won't work when the app is closed**: because Daily Balance has no backend push server, scheduled reminders (missing entries, bedtime, screen limit, and break alerts) and optional browser notifications only fire while the app is open in an active tab or window.
- **Not medical or therapy advice**: the Coach and scoring engine offer warm, general lifestyle guidance — never medical diagnosis, extreme dieting advice, or therapy.
- **Safe exports**: JSON backups omit your `geminiApiKey` by default unless you check *"Include Gemini API key in export"*. Importing a backup without an API key preserves any key already stored on your device.

---

## Project Structure

```text
daily-balance/
├── docs/screenshots/          # Verified desktop & mobile screenshots
├── public/                    # SVG favicon & 192/512/maskable PWA PNG icons
├── src/
│   ├── components/
│   │   ├── log/               # 7 daily-log cards, CategoryEffect, DailyLogEditor
│   │   ├── AmbientSky.tsx     # AMOLED live starfield & Clean White daylight mist
│   │   ├── BottomNav.tsx      # Responsive top glass bar (desktop) & bottom nav (mobile)
│   │   ├── CoachDrawer.tsx    # Portal-rendered AI Coach drawer & safe JSX renderer
│   │   ├── DayDetailModal.tsx # Portal-rendered day viewer/editor modal
│   │   ├── NudgeBanner.tsx    # Dismissible in-app reminder nudges
│   │   ├── NumberStepper.tsx  # Modern accessible pill stepper control
│   │   ├── ScoreExplanationCard.tsx
│   │   ├── TodayInsights.tsx  # Score ring, streaks bar, top 3 improvements
│   │   └── TrendCharts.tsx    # Recharts Weekly/Monthly 2-col dashboard
│   ├── db/
│   │   ├── sampleData.ts      # 21-day Indian meal & ₹ expense seed data
│   │   └── storage.ts         # IndexedDB CRUD, theme/accent sync, JSON backup/restore
│   ├── screens/
│   │   ├── TodayScreen.tsx
│   │   ├── CalendarScreen.tsx
│   │   └── SettingsScreen.tsx
│   ├── services/
│   │   ├── coachFallback.ts   # Chat-to-log parser & warm offline rule-based guide
│   │   ├── gemini.ts          # Gemini API client (x-goog-api-key header auth)
│   │   └── reminders.ts       # In-app & browser reminder evaluator
│   ├── utils/
│   │   ├── dates.ts           # Local YYYY-MM-DD & midnight-crossing sleep math
│   │   ├── foodEstimator.ts   # Offline Indian & everyday food estimator
│   │   └── scoring.ts         # Weighted Day Score, streaks & improvements
│   ├── App.tsx
│   ├── index.css              # AMOLED/Light + 6 accent palettes & ambient keyframes
│   ├── main.tsx
│   └── types.ts
├── index.html                 # Pre-paint theme/accent/ambient sync script
├── package.json
├── tsconfig.json
└── vite.config.ts             # Vite + Tailwind v4 + Workbox PWA config
```

---

## Deploying & Continuing Development

Daily Balance builds to a static `dist/` directory with no server runtime required. You can deploy it directly to **Vercel**, **Netlify**, **Cloudflare Pages**, or **GitHub Pages** (`npm run build` → publish `dist/`).

> **Tip:** If hosting on a GitHub Pages subpath (e.g. `https://<user>.github.io/daily-balance/`), set `base: '/daily-balance/'` in `vite.config.ts` and adjust the manifest `start_url`/`scope` accordingly.
