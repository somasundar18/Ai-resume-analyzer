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
   - PowerShell: `.\start.ps1`
   - Command Prompt: `start.bat`
