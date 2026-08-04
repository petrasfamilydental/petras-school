# Petra's Summer School

A summer test-practice app for Isabel (grade 6) and Delila (grade 4). Pick a student, pick a subject, answer 10 questions, earn XP.

- 1-5 correct → 5 XP
- 6-8 correct → 10 XP
- 9 correct → 15 XP
- 10 correct → 25 XP

## Stack

- Node.js + Express (server + static frontend, plain HTML/CSS/JS, no build step)
- PostgreSQL via [Neon](https://neon.tech) — stores students, XP, and test history
- Deployed on [Railway](https://railway.app), auto-deploying from GitHub

## Local development

1. `npm install`
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to your Neon connection string (get it from the Neon dashboard, "Connection string" — it looks like `postgresql://user:pass@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require`).
3. `npm start`
4. Open http://localhost:3000

The database schema (`db/schema.sql`) is applied automatically on startup, and it seeds the two student rows (Isabel, Delila) if they don't already exist.

## Deploying

1. **Neon**: create a project (free tier is plenty), copy the connection string.
2. **GitHub**: push this repo to a new GitHub repo.
3. **Railway**: create a new project → "Deploy from GitHub repo" → select this repo. Railway auto-detects Node and runs `npm install` + `npm start`.
4. In Railway's project settings, add an environment variable `DATABASE_URL` with the Neon connection string. Railway sets `PORT` automatically.
5. Every push to the connected GitHub branch will auto-redeploy on Railway.

## Project structure

- `server.js` — Express API (students, subjects, start/submit test)
- `db/` — Postgres schema + connection pool
- `data/questions-grade4.json`, `data/questions-grade6.json` — question banks (120 questions each, 8 subjects x 15, mix of multiple-choice / true-false / fill-in-the-blank)
- `public/` — frontend (profile picker → subject picker → quiz → results)
