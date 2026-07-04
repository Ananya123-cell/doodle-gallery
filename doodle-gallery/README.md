# Doodle Gallery

A full-stack drawing app: sign in, sketch on an HTML5 canvas, pin your
doodle to your own corkboard, and optionally share it to a public feed.

## Architecture

```
┌─────────────────┐        HTTP / JSON        ┌──────────────────┐
│  React frontend  │  ───────────────────────▶ │  Express backend  │
│  (Vite, port     │  ◀─────────────────────── │  (Node, port 4000) │
│   5173)           │   JWT + doodle images       └─────────┬─────────┘
└─────────────────┘                                        │
                                                             ▼
                                                   ┌──────────────────┐
                                                   │  SQLite (doodles.db) │
                                                   │  users + doodles      │
                                                   │  + /uploads/*.png     │
                                                   └──────────────────┘
```

- **Frontend** — React (Vite).
  - `AuthContext` holds the signed-in user and JWT, and checks
    `/api/auth/me` on load so refreshing the page keeps you logged in.
  - `AuthPage` — combined login / signup form.
  - `DoodleCanvas` — freehand drawing via the Canvas API.
  - `Gallery` — your board or the public feed, with search, rename,
    delete, and a public/private toggle per doodle.
- **Backend** — Node + Express REST API, JWT auth (`jsonwebtoken`) with
  bcrypt-hashed passwords (`bcryptjs`).
- **Persistence** — doodle images are decoded from base64 and written to
  `backend/uploads/` as PNG files; users and doodle metadata live in a
  SQLite database (`better-sqlite3`, a single `.db` file, no external
  database server needed). Each doodle row has a `user_id`, so a doodle
  can only be edited or deleted by the person who drew it.

## Features

- **Accounts** — sign up / log in with a username + password. Passwords
  are hashed with bcrypt; sessions use a signed JWT stored in
  `localStorage`.
- **Personal board** — every doodle you save is private to you by default.
- **Public feed** — flip a doodle to 🌐 public and it shows up in the
  shared feed (with your username attached) for everyone, including
  logged-out visitors, to browse.
- **Search** — filter your board or the public feed by title.
- **Rename** — click a doodle's title to edit it inline.
- **Download / delete** — download any doodle as a PNG; delete your own.

## API reference

| Method | Route                | Auth      | Description                          |
|--------|-----------------------|-----------|---------------------------------------|
| POST   | `/api/auth/register`  | —         | Create an account, returns `{ token, user }` |
| POST   | `/api/auth/login`     | —         | Log in, returns `{ token, user }`     |
| GET    | `/api/auth/me`        | required  | Current user from the token           |
| GET    | `/api/doodles?q=`     | required  | Your doodles, optional title search   |
| GET    | `/api/doodles/public?q=` | optional | Public doodles from every user     |
| POST   | `/api/doodles`        | required  | Save `{ title, dataUrl, isPublic }`   |
| PATCH  | `/api/doodles/:id`    | required, owner only | Rename / toggle `isPublic`    |
| DELETE | `/api/doodles/:id`    | required, owner only | Delete a doodle               |

All authenticated requests send `Authorization: Bearer <token>`.

## Running it locally

You'll need [Node.js](https://nodejs.org) 18+ installed.

**1. Start the backend**
```bash
cd backend
npm install
cp .env.example .env   # then edit JWT_SECRET to a random string
npm start
# API running at http://localhost:4000
```

**2. Start the frontend** (in a second terminal)
```bash
cd frontend
npm install
npm run dev
# App running at http://localhost:5173
```

Vite proxies `/api` and `/uploads` requests to the backend during dev
(see `frontend/vite.config.js`), so you don't need to configure CORS URLs
by hand. Open `http://localhost:5173`, sign up for an account, and start
drawing.

## Deploying it

- **Backend** — deploy to [Render](https://render.com) or
  [Railway](https://railway.app). Point the start command at `npm start`
  inside `backend/`, and set a real `JWT_SECRET` environment variable
  (don't ship the `.env.example` default). SQLite's `doodles.db` file
  will live on that service's disk — fine for a demo, though some free
  tiers don't persist disk across restarts; swapping in hosted Postgres
  (e.g. via Supabase) is the natural next step for durable storage.
- **Frontend** — deploy to [Vercel](https://vercel.com) or
  [Netlify](https://netlify.com). Set the build command to
  `npm run build` (in `frontend/`) and point API calls at your deployed
  backend URL (replace the relative `/api` calls in `src/api.js`, or add
  a rewrite rule), since Vite's dev-only proxy won't apply in production.

## Ideas for extending it further

- Add email verification / password reset flow.
- Add "follow" relationships and a personalized feed instead of one
  global public feed.
- Add likes or comments on public doodles.
- Swap SQLite for Postgres and deploy with a proper connection pool.
- Add pagination or infinite scroll once a board has hundreds of doodles.
- Write API tests (Jest + Supertest) and a CI workflow that runs them.

## Project structure

```
doodle-gallery/
├── backend/
│   ├── server.js        Express app + routes (auth + doodles)
│   ├── auth.js           JWT signing/verifying, bcrypt helpers, middleware
│   ├── db.js             SQLite connection + schema (users, doodles)
│   ├── .env.example       JWT_SECRET / PORT template
│   ├── uploads/           saved PNGs (gitignored except .gitkeep)
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── AuthPage.jsx    login / signup form
    │   │   ├── DoodleCanvas.jsx
    │   │   └── Gallery.jsx     board + public feed, search, rename
    │   ├── AuthContext.jsx     current-user/session state
    │   ├── App.jsx
    │   ├── api.js              fetch wrappers + token storage
    │   └── index.css
    ├── index.html
    ├── vite.config.js
    └── package.json
```
