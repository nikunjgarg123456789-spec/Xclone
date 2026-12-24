# XClone

A text-based clone of X (Twitter) with the light theme, username/password auth,
onboarding, a pre-seeded feed, and an AI mention system
(`@grok`, `@gemini`, `@groq`, `@openrouter`).

**Stack:** React + Vite · Node.js + Express · MongoDB + Mongoose · Gemini / Groq / OpenRouter

## Stages implemented

| Stage | What | Where |
| ----- | ---- | ----- |
| 1 | Frontend: 3-column light theme, auth, onboarding, feed, thread view, profile, explore, notifications, bookmarks, Grok page | `src/` |
| 2 | REST API + basic auth (`x-user-id` header, no JWT). Routes only map URLs to controllers. | `backend/routes`, `backend/controllers` |
| 3 | MongoDB schemas (User, Post, Notification, AIMessageMeta) + `npm run seed` | `backend/models`, `backend/seed.js`, `backend/seedData` |
| 4 | LLM tagging, `@grok` auto-router, thread context, retry/fallback, token optimization | `backend/services` |

## Setup

### 1. Requirements
- Node.js 20+
- MongoDB running locally (or an Atlas URI)

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env     # then fill in your values
npm run seed             # populate users, posts, replies, AI accounts
npm run dev              # http://localhost:5000
```

`.env` is ignored by Git. Never commit real API keys.

The seed script creates 10 accounts, 24 posts with #hashtags and @mentions,
5 reposts, 13 replies (including nested threads and two AI answers with model
labels), likes, bookmarks and view counts. All seeded accounts use the
`DEMO_PASSWORD` from your `.env`:

| Handle | What it is |
| ------ | ---------- |
| `@techtalk`, `@devnotes` | Tech news and developer tips |
| `@campuspulse`, `@codingclub`, `@sportsdesk` | Campus news, events and sports |
| `@globalbrief` | World and business news |
| `@grok`, `@gemini`, `@groq`, `@openrouter` | AI accounts that answer when tagged |

The seed script can be re-run safely: it skips anything that already exists
and never changes data created by real users.

## Backend structure

```
backend/
  routes/        URL -> controller mapping only
  controllers/   request handling (auth, user, post read/write/interaction,
                 notification, search, trend, ai)
  services/      AI providers, routing and thread context
  utils/         validation, password hashing, post serialisation
  models/        Mongoose schemas
  seedData/      accounts, posts and replies used by npm run seed
```

### 3. Frontend

```bash
npm install
npm run dev              # http://localhost:5173
```

## Using the AI

- `@gemini`, `@groq`, `@openrouter` in a post or reply call that provider and
  post the answer as a threaded reply, labelled with the provider and model.
- `@grok` inspects the thread (coding, reasoning, creative, factual) and picks
  the best provider automatically.
- Set `AI_MOCK_MODE=true` to try the flow without API keys.
  `AI_MOCK_FAIL_PROVIDER=groq` simulates a failing provider to show fallback.

## API summary

| Method | Route |
| ------ | ----- |
| POST | `/api/auth/signup`, `/api/auth/login` |
| GET | `/api/auth/me` |
| PUT | `/api/users/onboarding`, `/api/users/profile` |
| GET | `/api/users/:handle` |
| POST | `/api/users/:id/follow` |
| GET | `/api/posts/feed?tab=foryou\|following`, `/api/posts/:id`, `/api/posts/bookmarks` |
| POST | `/api/posts`, `/api/posts/:id/reply`, `/like`, `/repost`, `/bookmark`, `/view` |
| PUT / DELETE | `/api/posts/:id` |
| GET | `/api/search?q=`, `/api/trends`, `/api/notifications` |
| POST | `/api/ai/chat` |

## Architecture notes

**@grok auto-routing.** The latest message decides the task type (the whole thread
is a tie-breaker). Each type has a provider order, for example coding -> Groq,
Gemini, OpenRouter and reasoning -> Gemini, OpenRouter, Groq.

**Context preservation.** On every AI tag the backend loads the parent chain and
earlier replies of the thread from MongoDB, so switching models mid-thread keeps
the full conversation. AI replies are sent as `assistant` messages.

**Token optimization.** Messages are trimmed, merged, windowed to the last
`AI_HISTORY_WINDOW` entries, and replies are capped by `AI_MAX_OUTPUT_TOKENS`
with a short-answer system prompt.

**Failure handling.** Each provider call has a timeout and retries 429 / 5xx /
timeouts with exponential backoff (honouring `Retry-After`). If it still fails,
the next provider is tried. A total time budget bounds the whole chain.
Model, tokens and latency are stored in `AIMessageMeta`.

## Scripts

| Command | Where | Purpose |
| ------- | ----- | ------- |
| `npm run dev` | root | Vite dev server |
| `npm run build` | root | Production build |
| `npm run lint` | root | ESLint (frontend + backend) |
| `npm run dev` / `npm start` | backend | API server |
| `npm run seed` | backend | Seed MongoDB |

