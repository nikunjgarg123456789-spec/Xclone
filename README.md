# XClone

A text-based clone of X (Twitter) built with a light theme, username/password authentication, onboarding, a pre-seeded feed, social interactions, and AI-powered chat.

**Live Website:** https://xclone-frontend-u9mp.onrender.com

**Tech Stack:** React + Vite · Node.js + Express · MongoDB Atlas + Mongoose · Groq / Gemini / OpenRouter

## Stages Implemented

| Stage | Features                                                                                                                                 | Location                                                |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1     | Frontend: 3-column light theme, authentication, onboarding, feed, thread view, profile, explore, notifications, bookmarks, and Grok page | `src/`                                                  |
| 2     | REST API, authentication, user management, posts, and interactions                                                                       | `backend/routes`, `backend/controllers`                 |
| 3     | MongoDB schemas, seeded users and posts, replies, and AI account data                                                                    | `backend/models`, `backend/seed.js`, `backend/seedData` |
| 4     | AI integration, Grok chat, provider routing, thread context, and fallback handling                                                       | `backend/services`                                      |

## Live Deployment

The application is deployed using Render, with MongoDB Atlas as the cloud database.

| Component | Platform           |
| --------- | ------------------ |
| Frontend  | Render Static Site |
| Backend   | Render Web Service |
| Database  | MongoDB Atlas      |

**Frontend URL:** https://xclone-frontend-u9mp.onrender.com

The frontend communicates with the deployed backend through the `VITE_API_URL` environment variable.

## Features

- Username/password signup and login.
- User onboarding and profile management.
- Three-column X-style light-theme interface.
- Pre-seeded feed with sample accounts and posts.
- Create, edit, and delete posts.
- Like, repost, bookmark, and reply functionality.
- Thread view and user profiles.
- Explore, search, trends, and notifications.
- AI-powered chat and provider integration.
- Persistent user sessions and MongoDB-backed data.

## Setup

### 1. Requirements

- Node.js 20+
- MongoDB running locally or a MongoDB Atlas connection.
- API keys for the AI providers you want to use.

### 2. Clone the Repository

```bash
git clone https://github.com/nikunjgarg123456789-spec/Xclone.git
cd Xclone
```

### 3. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a reference and configure the required environment variables.

```bash
npm run seed
npm run dev
```

The backend runs locally at:

`http://localhost:5000`

### 4. Frontend Setup

Open another terminal:

```bash
cd Xclone
npm install
npm run dev
```

The frontend runs locally at:

`http://localhost:5173`

## Environment Variables

Configure the required environment variables in your local backend `.env` file and in the Render backend environment settings.

Typical variables include:

- `MONGO_URI`
- `GROQ_API_KEY`
- `GEMINI_API_KEY` (if used)
- `OPENROUTER_API_KEY` (if used)
- `FRONTEND_URL`
- `PORT`

For the frontend deployment, configure:

- `VITE_API_URL` — deployed backend base URL.

**Security:** Never commit `.env` files or expose real API keys, database credentials, or passwords.

## AI Integration

XClone includes an AI chat feature and supports multiple AI providers.

- `@gemini`, `@groq`, and `@openrouter` can be used to invoke their respective providers where configured.
- `@grok` provides an AI chat experience.

AI provider availability depends on valid API credentials, provider availability, and backend configuration.

## Backend Structure

```text
backend/
  routes/        API route definitions
  controllers/   Request handling and application logic
  services/      AI providers and routing logic
  utils/         Validation, password hashing, serialization
  models/        Mongoose schemas
  seedData/      Sample accounts, posts and replies
  seed.js        Database seeding script
  server.js      Express server entry point
  config/        Database connection
```

## API Summary

| Method       | Route                     | Purpose              |
| ------------ | ------------------------- | -------------------- |
| POST         | `/api/auth/signup`        | Register a user      |
| POST         | `/api/auth/login`         | Login                |
| GET          | `/api/auth/me`            | Get current user     |
| PUT          | `/api/users/onboarding`   | Complete onboarding  |
| PUT          | `/api/users/profile`      | Update profile       |
| GET          | `/api/users/:handle`      | Get user profile     |
| POST         | `/api/users/:id/follow`   | Follow/unfollow user |
| GET          | `/api/posts/feed`         | Get feed             |
| GET          | `/api/posts/:id`          | Get post/thread      |
| POST         | `/api/posts`              | Create post          |
| POST         | `/api/posts/:id/reply`    | Reply to post        |
| POST         | `/api/posts/:id/like`     | Like/unlike          |
| POST         | `/api/posts/:id/repost`   | Repost               |
| POST         | `/api/posts/:id/bookmark` | Bookmark             |
| PUT / DELETE | `/api/posts/:id`          | Update/delete post   |
| GET          | `/api/search?q=`          | Search               |
| GET          | `/api/trends`             | Get trending topics  |
| GET          | `/api/notifications`      | Get notifications    |
| POST         | `/api/ai/chat`            | AI chat              |

## Scripts

| Command         | Location | Purpose                           |
| --------------- | -------- | --------------------------------- |
| `npm run dev`   | Root     | Start frontend development server |
| `npm run build` | Root     | Build frontend for production     |
| `npm run lint`  | Root     | Run linting                       |
| `npm run dev`   | Backend  | Start backend development server  |
| `npm start`     | Backend  | Start backend server              |
| `npm run seed`  | Backend  | Seed MongoDB database             |

## Deployment

The project is deployed on Render.

- Frontend is hosted as a Render Static Site.
- Backend is hosted as a Render Web Service.
- MongoDB Atlas stores application data.
- Environment variables configure the frontend/backend connection and AI providers.

**Live Project:** https://xclone-frontend-u9mp.onrender.com

**GitHub Repository:** https://github.com/nikunjgarg123456789-spec/Xclone
