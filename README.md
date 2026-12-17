# School Transport Management System

React Native (Expo + TypeScript) mobile/web application with a Node.js/Express + MySQL backend supporting four role-based experiences: **Admin**, **Driver**, **Attendant**, and **Parent**.

## Project Structure

- `backend/` — Express + TypeScript API and MySQL schema/seed (`backend/.env` is local only; commit `backend/.env.example`)
- `mobile/` — Expo React Native + TypeScript app (`mobile/.env` is local only; commit `mobile/.env.example`)
- `Plan.md` — Product & architecture specification

## Local Setup for Teammates

1. Copy env templates:
   - `backend/.env.example` → `backend/.env`
   - `mobile/.env.example` → `mobile/.env`
2. Ensure MySQL is running on port `3306` and update `DATABASE_URL` in `backend/.env` if needed.
3. Install dependencies and initialize/seed MySQL:
   ```powershell
   cd backend
   npm install
   npm run db:seed
   npm run dev
   ```
4. Run the mobile/web app in another terminal:
   ```powershell
   cd mobile
   npm install --legacy-peer-deps
   npm run web   # or: npm start
   ```

## Team Collaboration & Conflict Prevention Rules

- **Work on a feature branch per task/role:**
  - `mobile/src/features/parent/`
  - `mobile/src/features/admin/`
  - `mobile/src/features/driver/`
  - `mobile/src/features/attendant/`
  - `backend/src/routes/`
- **Never commit** `node_modules/`, `.env`, `.expo/`, or `backend/dist/`.
- **Database changes:** Put schema updates in `backend/src/db/schema.sql` (or numbered SQL migrations) and seed updates in `backend/src/db/seed.ts`.
- **Sharing updates before GitHub is ready:**
  ```powershell
  git checkout -b feature/my-task
  git add .
  git commit -m "Describe change"
  git bundle create my-task.bundle main..HEAD
  ```
  The maintainer merges the bundle into `main`:
  ```powershell
  git fetch my-task.bundle HEAD:feature/my-task
  git merge feature/my-task
  ```
- **Connecting GitHub later:**
  ```powershell
  git remote add origin <github-repo-url>
  git push -u origin main
  ```
