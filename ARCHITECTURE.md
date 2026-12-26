# Krikbuzz Live — Architecture

## Overview

Krikbuzz Live is structured as a single Git repository housing two decoupled applications:

1. **`frontend/`** — Client-side Single Page Application (SPA) built with React, Vite, TypeScript, and Tailwind CSS.
2. **`backend/`** — REST API, native WebSocket (`ws`) server, match simulator host, and AI commentary service built with Node.js, Express, and TypeScript.

There is intentionally **no shared root `package.json`** so that Vercel (`frontend/`) and Render (`backend/`) can build, install, and deploy each service independently.

## Tech Stack

### Frontend (`frontend/`)
- **Framework**: React + Vite + TypeScript
- **Styling**: Tailwind CSS
- **Routing**: React Router (`react-router-dom`)
- **HTTP Client**: Axios (configured with `VITE_API_URL`)
- **Icons**: Lucide React
- **Hosting**: Vercel (Root Directory: `frontend/`)

### Backend (`backend/`)
- **Runtime & Server**: Node.js + Express.js + TypeScript
- **Database**: MongoDB Atlas via Mongoose
- **Authentication**: JWT (`jsonwebtoken`) + `bcrypt`
- **Validation**: Zod
- **Real-time**: Native WebSocket (`ws`) attached to the Express HTTP server
- **AI**: Google Gemini API (`@google/genai`)
- **Hosting**: Render (Root Directory: `backend/`)

## Key Architectural Decisions

### 1. Independent Deployments
- `frontend/` includes `vercel.json` for SPA client-side routing rewrites.
- `backend/` binds to `process.env.PORT` on `0.0.0.0` as required by Render.

### 2. Real-time WebSocket & Server-Side Simulator
- The `ws` WebSocketServer attaches directly to Node's `http.Server` instance so HTTP and WebSocket traffic share the same port on Render.
- Match simulation runs on the backend server process, independent of active browser sessions. Clients connect via WebSocket to receive live state updates.

### 3. Centralized Error Handling & Validation
- Express routes forward errors to a centralized error-handling middleware in `backend/src/middleware/errorHandler.ts`.
- Request payloads are validated using Zod schemas before reaching controllers.
