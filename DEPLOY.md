# Deployment Guide — Career Pulse

This guide covers hosting Career Pulse on any Node.js + MySQL + static-site environment without assuming a specific cloud provider.

## 1. Requirements

- **Node.js:** Current LTS (v20+ or v22+/v24+)
- **MySQL:** 8.0+
- **Google Gemini API Key:** For `@google/genai` (`gemini-3.5-flash-lite` and `gemini-embedding-001`)
- **Persistent Disk (Recommended):** For storing uploaded candidate resumes (`UPLOADS_DIR`)

---

## 2. Environment Variables (Placeholders Only)

### Backend Service
| Variable | Required | Description / Example |
| --- | --- | --- |
| `PORT` | Yes (default `5000`) | Port the Express server listens on |
| `NODE_ENV` | Yes (`production`) | Enables strict startup security checks |
| `FRONTEND_URL` | Yes | Allowed CORS origin(s), e.g. `https://app.example.com` (comma-separated for multiple) |
| `DATABASE_URL` | Yes | MySQL connection string: `mysql://USER:PASSWORD@HOST:3306/career_pulse` |
| `JWT_SECRET` | Yes | Strong random secret (**minimum 32 characters**; server refuses to start in production if weak) |
| `JWT_EXPIRES_IN` | Optional | JWT lifetime, e.g. `7d` |
| `GEMINI_API_KEY` | Yes | Google Gemini API key (backend only, never exposed to frontend) |
| `ADMIN_EMAIL` | For seed | Admin login email, e.g. `admin@example.com` |
| `ADMIN_PASSWORD` | For seed | Strong admin password used by `prisma db seed` |
| `ADMIN_NAME` | Optional | Display name for the seeded admin account |
| `UPLOADS_DIR` | Recommended | Absolute path on persistent storage for resume uploads, e.g. `/var/data/career-pulse/uploads` |

### Frontend Static Build
| Variable | Required | Description / Example |
| --- | --- | --- |
| `VITE_API_URL` | Yes (in prod) | Public URL of the backend API, e.g. `https://api.example.com` (no trailing slash). Leave empty in local dev to use Vite's `/api` proxy. |

---

## 3. Backend Setup & Start

Run these commands from `backend/`:

```bash
# 1. Install dependencies
npm ci

# 2. Generate Prisma Client
npx prisma generate

# 3. Apply database migrations (NEVER use migrate dev in production)
npx prisma migrate deploy

# 4. Seed admin user and initial job datasets (safe to re-run; preserves admin edits/deletes)
npx prisma db seed

# 5. Start the API server (runs prisma migrate deploy + node src/server.js)
npm start
```

### Health Check
Verify the backend is running:
```bash
GET https://api.example.com/api/health
```

---

## 4. Frontend Build & Hosting

Run these commands from `frontend/`:

```bash
# 1. Install dependencies
npm ci

# 2. Build static assets (ensure VITE_API_URL is set in the build environment)
VITE_API_URL="https://api.example.com" npm run build
```

Deploy the generated `frontend/dist/` folder to any static host or CDN.

### Required SPA Routing Setting (Page Refresh Support)
Because Career Pulse uses client-side routing (React Router 6), refreshing on routes like `/candidate/dashboard` or `/admin/jobs` will return `404` unless your host rewrites unknown paths to `index.html`:

- **Static Hosts (Netlify / Cloudflare Pages / etc.):** `frontend/public/_redirects` is already included with:
  ```text
  /* /index.html 200
  ```
- **Nginx:**
  ```nginx
  location / {
    try_files $uri $uri/ /index.html;
  }
  ```
- **Other Platforms:** Configure a rewrite/fallback rule sending all non-file requests (`/*`) to `/index.html` with HTTP `200`.

---

## 5. Security & Persistence Notes

- **CORS:** Backend allows requests only from `FRONTEND_URL`.
- **Rate Limiting:** `POST /api/auth/login`, `POST /api/auth/register`, and all Gemini-powered endpoints are rate-limited (`429` on excess requests).
- **Persistent Uploads:** Mount a persistent volume and point `UPLOADS_DIR` to it so uploaded PDF/DOCX resumes survive container restarts.
- **Secrets:** Never commit `.env` files, API keys, passwords, or uploaded resumes to git.
