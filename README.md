# CodeVault

An interactive multi-language coding workspace where students can learn programming languages, organize reusable code in Git-repo-style multi-file folders, and execute code directly in the browser.

## Features
- **IDE-Style Layout**: Collapsible multi-file tree, Monaco Editor, interactive `stdin`/`stdout`/`stderr` console, and execution metrics (runtime ms, memory).
- **Multi-Language & Multi-File Execution**: Python, JavaScript, TypeScript, Java, and C++ via Piston API or local sandboxed runner.
- **Dual-Mode Learning**: Structured lessons with automated test-case evaluation + **Save to My Vault** + Freeform Playgrounds & Templates + **Guest Playground**.
- **Side-by-Side Language Comparison**: Run and compare two languages simultaneously.
- **Sharing**: Private by default with optional read-only / forkable share links (`/?share=<token>`).

## Quick Start (Local)

### 1. Backend
```bash
cd backend
npm install
npx prisma db push
npm run db:seed
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Demo account: `student@codevault.dev` / `password123`.

## Quick Start (Docker)
```bash
docker compose up --build
```
