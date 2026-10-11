---
name: verify-change
description: Verifies implemented changes by running the project's available formatters, linters, tests, type checks and builds. Use after modifying application code.
---
# Verify Change

Use this skill after implementing a code change.

## Step 1 - Detect project technology

Inspect the repository for verification tools and configuration.
Do not introduce new testing tools just to complete verification.

### Project Verification Reality (IncubadoraEnLinea)

This repository is a **monolithic Node.js (Express) + Vanilla HTML/CSS/JS** application with the following verification constraints:

- **Build**: No build or bundling step exists (pure static HTML/CSS/JS and Node CommonJS).
- **Formatter**: No CLI formatter configured (VS Code relies on internal formatting).
- **Linter**: No ESLint or linter scripts configured.
- **Type Checker**: No TypeScript or type checker configured.
- **Unit & Integration Tests**: No automated test suite configured (`npm test` exits with code 1 by default).
- **Docker**: No `Dockerfile` or `docker-compose.yml` present in repository.

---

## Step 2 - Applicable Verification Workflow

When modifying code in this repository, execute the following verification steps:

### 1. Syntax Validation (Backend JavaScript)
Validate JavaScript syntax without executing code using Node's native checker:

- **Single file**:
  ```bash
  node --check backend/controladores/<archivo>.js
  ```
- **All backend files (PowerShell)**:
  ```powershell
  Get-ChildItem -Path backend -Recurse -Filter *.js | Where-Object { -not ($_.FullName -match "node_modules") } | ForEach-Object { node --check $_.FullName }
  ```

### 2. Dependency & Import Verification
- Ensure dependencies used in code are declared in `backend/package.json` (note: `exceljs` is currently at root `package.json`).
- Ensure required modules resolve correctly without missing exports.

### 3. API Contract and Caller Inspection
- When modifying an endpoint or controller, grep across `frontend/` to inspect all callers and ensure request payloads and response contracts are preserved.

### 4. Development Server & Health Check (Smoke Test)
- **Start server**:
  ```bash
  cd backend
  node server.js
  # Or with Node 18+ auto-reload:
  node --watch server.js
  ```
- **Verify database connectivity**:
  ```powershell
  Invoke-RestMethod http://localhost:3001/test-db
  # Expected: @{success=True; fecha_actual=...}
  ```

### 5. Frontend Sanity Checks
- Verify static asset paths (`/css/`, `/images/`).
- Confirm endpoint URLs invoked by `fetch()` match routes mounted in `backend/server.js`.

---

## Step 3 - Analyze Failures

If verification fails:

1. Determine whether the failure existed before the change or was introduced by the current task.
2. Fix failures introduced by the current change.
3. Do not modify unrelated functionality merely to make checks pass.

---

## Step 4 - Report

Report:

- commands executed
- checks passed
- checks failed
- files involved
- remaining risks
