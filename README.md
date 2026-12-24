# CodeVault

An interactive, multi-language coding workspace and learning platform where students can learn programming languages, organize reusable code in Git-repo-style multi-file folders, compare languages side-by-side, and execute code directly in the browser.

---

## Features

- **IDE-Style Workspace**: Collapsible multi-file tree, Monaco Editor, interactive `stdin` / `stdout` / `stderr` console, and execution metrics (runtime in `ms` and memory usage).
- **14 Supported Languages**: Python 3, JavaScript (Node), TypeScript, Java, C++, C, Go, Rust, Ruby, PHP, C#, Kotlin, Swift, and SQL (SQLite).
- **Multi-File Execution**: Run projects with multiple files and nested folders (e.g., `main.py` importing `utils/math_helpers.py`).
- **Dual-Mode Learning**:
  - **Learn Tracks**: Curated lessons with starter code, automated test-case evaluation, and one-click **Save to My Vault**.
  - **Freeform Playgrounds & Templates**: Personal workspaces, reusable templates, and a **Guest Playground** mode.
- **Side-by-Side Language Comparison**: Write and run the same algorithm in two languages simultaneously.
- **AI Code Mentor**: Contextual **Explain Error** button on `stderr` and **Get Hint** button in Learn Tracks (powered by Gemini `gemini-2.0-flash` with a built-in rule-based fallback).
- **Minimal Black & White UI**: Clean monochrome design with **Light / Dark mode** toggle.
- **Accounts, Sharing & Export**:
  - Email/Password + **Google Sign-In (OAuth 2.0)**.
  - Private by default, with optional shareable read-only / forkable links (`/?share=<token>`).
  - One-click **Export** (`.zip` from the IDE or JSON via `GET /api/workspaces/:id/export`).
- **Keyboard Shortcuts**: `Ctrl/Cmd + Enter` to Run, `Ctrl/Cmd + S` to Save.

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Monaco Editor (`@monaco-editor/react`), Lucide Icons
- **Backend**: Node.js, Express, TypeScript, Prisma ORM (SQLite by default; PostgreSQL-ready)
- **Execution Engine**: Piston API (`PISTON_URL`) or local sandboxed runner fallback

---

## Project Structure

```text
CodeVault/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma       # Database schema (User, Workspace, WorkspaceFile, Lesson, Submission)
│   ├── src/
│   │   ├── middleware/auth.ts  # JWT authentication middleware
│   │   ├── routes/             # auth, workspaces, lessons, execute, mentor
│   │   ├── services/executor.ts# Multi-file Piston & local execution engine
│   │   ├── seed.ts             # Seeds lessons, templates, and demo user
│   │   └── index.ts            # Express server entry point
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/         # FileTree, OutputPanel, CompareView, AuthModal
│   │   ├── utils/              # ZIP workspace exporter
│   │   ├── App.tsx
│   │   └── types.ts
│   ├── Dockerfile
│   └── package.json
├── docs/
│   └── ARCHITECTURE.md
└── docker-compose.yml
```

---

## Local Installation & Setup

### Prerequisites
- **Node.js** v18+ and **npm**
- **Python 3** (for local Python & SQL execution)
- *(Optional)* `g++`, `gcc`, `javac`, `go`, `rustc`, `ruby`, `php` if running compiled languages locally without Docker/Piston.

### 1. Clone the Repository
```bash
git clone https://github.com/shubhamgaddam63/CodeVault.git
cd CodeVault
```

### 2. Backend Setup
```bash
cd backend
npm install
```

Create `backend/.env` (or edit the existing one):
```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="change-this-to-a-strong-random-secret"
PORT=4000
PISTON_URL=""
GOOGLE_CLIENT_ID=""
GEMINI_API_KEY=""
```

Initialize the database, seed starter lessons/templates, and start the server:
```bash
npx prisma db push
npm run db:seed
npm run dev
```
The backend will run at `http://localhost:4000`.

### 3. Frontend Setup
Open a new terminal:
```bash
cd frontend
npm install
```

Create `frontend/.env` (if using Google Sign-In):
```env
VITE_GOOGLE_CLIENT_ID=""
```

Start the frontend dev server:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

**Demo Account:**
- Email: `student@codevault.dev`
- Password: `password123`

---

## Docker Setup (All 14 Languages)

To run the entire stack—including a self-hosted **Piston** container with all 14 language runtimes pre-installed:

```bash
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`
- Piston Sandbox: `http://localhost:2000`

---

## Optional Integrations

### Google Sign-In (OAuth 2.0)
1. Go to [Google Cloud Console](https://console.cloud.google.com/) → **Google Auth Platform** → **Clients**.
2. Create an **OAuth 2.0 Client ID** (**Web application**).
3. Add `http://localhost:5173` (and your production URL) to **Authorized JavaScript origins**.
4. Paste the Client ID into `backend/.env` (`GOOGLE_CLIENT_ID`) and `frontend/.env` (`VITE_GOOGLE_CLIENT_ID`), then restart both servers.

### Gemini AI Code Mentor
1. Get a free API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Add it to `backend/.env` as `GEMINI_API_KEY="your-key"` and restart the backend.
