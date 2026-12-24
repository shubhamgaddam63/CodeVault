# CodeVault — System Architecture & Database Schema

## 1. High-Level Architecture

CodeVault is an interactive multi-language coding workspace and learning platform:

- **Frontend (`frontend/`)**: React 18 + TypeScript + Vite + Tailwind CSS + Monaco Editor (`@monaco-editor/react`).
  - **IDE-Style Workspace**: Collapsible multi-file tree, tabbed Monaco editor, interactive `stdin`/`stdout`/`stderr` terminal, execution metrics (runtime ms, memory KB), and Markdown notes panel.
  - **Dual-Mode Learning**:
    - *Structured Language Tracks*: Curated lessons for Python, JavaScript/TypeScript, Java, and C++ with starter code, instructions, automated test-case evaluation, and one-click **"Save to My Vault"**.
    - *Freeform Playgrounds & Templates*: Git-repo-style nested folders/files, reusable workspace templates, and **Guest Playground** mode.
  - **Side-by-Side Language Comparison**: Dual-pane Monaco editors to write, compare, and run the same algorithm in two languages simultaneously.
  - **Sharing**: Private by default; optional read-only / forkable share links (`/share/:token`).

- **Backend (`backend/`)**: Node.js + Express + TypeScript + Prisma ORM.
  - **Auth**: JWT-based authentication (`bcrypt` password hashing) + Guest Playground support.
  - **Workspace & File CRUD**: Nested folder/file tree stored in DB, search/filter by workspace name, filename, tags, and code content.
  - **Execution Engine**:
    - Primary: **Piston API** (`PISTON_URL`, e.g. self-hosted Docker Piston container) with strict CPU/memory/timeout limits and multi-file support.
    - Local Fallback: Sandboxed child-process runner (`tmp` directory per run, strict timeout & output cap) for local development without Docker.
  - **Lesson Evaluator**: Runs user code against hidden/visible test cases and records submissions.

## 2. Database Schema (Prisma)

Core models:
- `User`: `id`, `email`, `name`, `passwordHash`, `createdAt`
- `Workspace`: `id`, `userId`, `name`, `description`, `language`, `tags` (JSON/string), `notes` (Markdown), `isTemplate`, `isPublic`, `shareToken`, `createdAt`, `updatedAt`
- `WorkspaceFile`: `id`, `workspaceId`, `path` (e.g. `src/utils.py`), `content`, `isFolder`, `updatedAt`
- `Lesson`: `id`, `slug`, `title`, `language`, `difficulty`, `description`, `starterFiles` (JSON), `testCases` (JSON), `order`
- `Submission`: `id`, `userId`, `lessonId`, `passed`, `runtimeMs`, `createdAt`
