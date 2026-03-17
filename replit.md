# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

### Meet App (`artifacts/meet-app`)
- **Type**: react-vite
- **Preview path**: `/`
- **Stack**: React + Vite + Firebase Auth + Supabase + Socket.io
- **Theme**: Light mode (dark mode for meeting room)

**Pages:**
- `/` — Public homepage (redirects to `/dashboard` if signed in)
- `/dashboard` — Protected dashboard (redirects to `/` if not signed in)
- `/meeting/:token` — Protected meeting room (redirects to `/` if not signed in)

**Features:**
- Homepage with hero "Start Now" button, features, stats sections
- Firebase Authentication (Google, GitHub, Email/Password)
- Supabase stores user records (email, auth_provider, etc.)
- Dashboard with "New Meeting" + "Join Meeting" quick actions
- Create Meeting → POST `/meetings` → shows joinToken to share
- Join Meeting → GET `/meetings/join/:token` → navigates to meeting room
- Meeting Room with local camera/mic, WebRTC-ready video grid, chat panel, participants panel
- Socket.io connection for real-time events
- End meeting via POST `/meetings/:id/end` (host only)

**Backend:**
- Base URL: `https://qztc3d9hpg.us-east-1.awsapprunner.com/api/v1`
- Auth: `Authorization: Bearer <Firebase JWT>`
- Endpoints: POST /meetings, GET /meetings/join/:token, POST /meetings/:id/end, GET /health
- WebSocket: Socket.io to `https://qztc3d9hpg.us-east-1.awsapprunner.com`

**Auth logic:**
- Email signup: sends email verification, saves to Supabase
- Google/GitHub signup: OAuth popup, saves to Supabase
- Strict provider matching — no account linking allowed
- On sign-in/sign-up success: redirects to `/dashboard`
- Route guards: ProtectedRoute (auth required), PublicRoute (redirect if auth'd)

**Environment variables (shared):**
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- `VITE_BACKEND_URL=https://qztc3d9hpg.us-east-1.awsapprunner.com`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `SMTP_SERVER`, `SMTP_PORT`, `SMTP_LOGIN`, `SMTP_KEY`, `SENDER_EMAIL`

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (local health/auth routes)
│   └── meet-app/           # Meet web app
│       └── src/
│           ├── lib/
│           │   ├── firebase.ts     # Firebase app + providers
│           │   ├── supabase.ts     # Supabase client + user helpers
│           │   └── api.ts          # Backend API client (meet backend)
│           ├── contexts/
│           │   └── AuthContext.tsx # Auth state + sign-in/up/out helpers
│           ├── components/
│           │   └── auth/
│           │       └── AuthDialog.tsx # Multi-step auth dialog
│           └── pages/
│               ├── Home.tsx        # Marketing homepage
│               ├── Dashboard.tsx   # User dashboard
│               └── Meeting.tsx     # Meeting room with video/chat
├── lib/                    # Shared libraries
└── scripts/                # Utility scripts
```
