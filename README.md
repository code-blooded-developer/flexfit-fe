# FlexFit — Frontend

Personalized fitness coaching app frontend built with **Next.js 16**, **TypeScript**, **Tailwind CSS v4**, and **React 19**.

Live app: [https://flexfiit.netlify.app/](https://flexfiit.netlify.app/)

## Stack

| Layer | Tool |
|-------|------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 |
| Animations | `motion/react` |
| Client state | Zustand |
| Server state | TanStack Query |
| Icons | Lucide React |
| Package manager | Bun |

## Getting started

```bash
bun install
bun dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command | Description |
|---------|-------------|
| `bun dev` | Start dev server |
| `bun build` | Production build |
| `bun start` | Start production server |
| `bun lint` | Run ESLint |

## Project structure

```
app/              Next.js App Router pages & layouts
├── (auth)/       Auth flow (landing, login, signup, forgot password)
├── (public)/     Public splash screen
└── (protected)/  Authenticated routes (guarded by proxy.ts)
    ├── onboarding/           Multi-step onboarding wizard
    ├── equipment-selection/  Equipment and variant configuration
    ├── exercise/             Exercise focus view (demo video, anatomy, cues, set logging)
    ├── rest/                 Rest countdown, next-up preview, catch-up logging
    ├── complete/             Guided workout completion summary
    └── (main)/               Core app shell with bottom nav (dashboard, workout)
components/       Shared UI components, workout sheets, thumbnails, & UI primitives
hooks/            Custom React & TanStack Query hooks (useAuth, useUserProfile, useSession, workout, …)
lib/              Utilities (api, apiError, errorUtils, fieldClass, instructions, narrow, session, utils, workoutFormat)
services/         API call functions (auth, profile, onboarding, equipment, workout)
store/            Zustand client stores (workoutStore, equipmentStore, sessionStore)
types/            TypeScript type definitions
public/           Static assets, equipment images, PWA icons, and service worker (sw.js)
proxy.ts          Next.js 16 proxy for HttpOnly cookie auth & token refresh
```

## Conventions

- **API calls** go through `lib/api.ts` — never fetch directly in components
- **Client state** → Zustand (`sessionStore` persisted in `localStorage` with 24h expiry), **Server state** → TanStack Query
- **Animations** use `motion/react` (not framer-motion)
- No `axios`, no `localStorage` for auth, no inline styles
- Auth uses HttpOnly cookies (handled by backend)

## Backend

Java Spring Boot API at `http://localhost:8080` in development (base path: `/api/v1`), with `/api/*` rewrites configured in `next.config.ts`.
