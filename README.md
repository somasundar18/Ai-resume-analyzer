# Career Pulse — AI Resume Analyzer & Interview Agent

Full-stack career readiness platform with two roles (`candidate`, `admin`), built with React 18 + Vite + Tailwind CSS + React Router 6, Node.js + Express, MySQL + Prisma, and Google Gemini (`@google/genai`).

## Prerequisites
- Node.js (current LTS)
- MySQL 8+

## Setup
1. Copy `.env.example` to `backend/.env` and fill in `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
2. Install dependencies:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
3. Run Prisma migrations and seed the admin account:
   ```bash
   cd backend
   npx prisma migrate dev --name init
   npx prisma db seed
   ```
4. Start both backend and frontend:
   - PowerShell: `.\start.ps1` (or `powershell -ExecutionPolicy Bypass -File .\start.ps1`)
   - Command Prompt: `start.bat`

## Scoring Rules (Deterministic Backend)

### Resume Score (0–100)
Calculated deterministically in `backend/src/modules/job/scoring.js`:
- **Skills (max 30):** 3 points per unique normalized skill (10+ skills = 30).
- **Projects (max 25):** Per project with a title: 6 base points + 2 if description is present + 2 if technologies are listed (capped at 25).
- **Experience & Internships (max 20):** 10 points per full-time experience entry + 8 points per internship entry (capped at 20).
- **Education (max 15):** 10 base points if education is present + 3 if degree and institution are present + 2 if year or score is present (capped at 15).
- **Certifications & Achievements (max 10):** 4 points per certification + 3 points per achievement (capped at 10).

### Selected JD Match % (0–100)
- **Skill (40%):** `(matched required skills / total required skills) * 100` (with alias normalization, e.g., `JS` = `JavaScript`).
- **Technology (20%):** `(matched required technologies / total required technologies) * 100`.
- **Experience (15%):** `min(100, (candidate months / required months) * 100)`.
- **Education (10%):** `100` if requirement is met, `50` for a related degree or still pursuing, `0` otherwise.
- **Semantic Similarity (15%):** `clamp(cosineSimilarity(resumeEmbedding, jdEmbedding), 0, 1) * 100`.
- If a JD does not state a requirement for a component, that component is omitted and its weight is redistributed proportionally across the active components.

