# ProjectFlow

Production-ready full-stack project management system built from the supplied ProjectFlow design suite.

## Stack

- React + Vite frontend in `client`
- Node.js + Express API in `server`
- Supabase Postgres with relational tables for users, projects, and tasks
- JWT authentication, bcrypt password hashing, Zod request validation, backend RBAC

## Local Development

1. Install dependencies:

   ```bash
   npm install --workspaces
   ```

2. Create environment files:

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

3. Set real values in `server/.env`:

   ```bash
   DATABASE_URL=your-supabase-postgres-connection-string
   JWT_SECRET=your-32-plus-character-secret
   CORS_ORIGIN=http://localhost:5173
   ADMIN_REGISTRATION_KEY=optional-key-for-admin-signups
   ```

4. Start the API:

   ```bash
   npm run dev:server
   ```

5. Start the frontend:

   ```bash
   npm run dev:client
   ```

For local development, the client reads `VITE_API_URL`. In production, the built client defaults to same-origin `/api`, so one Railway service can serve both frontend and backend.

## Supabase Setup

1. In Supabase, open **SQL Editor**.
2. Run [supabase/schema.sql](</C:/Users/aweso/OneDrive/Desktop/Ai planner/supabase/schema.sql>).
3. Copy your Postgres connection string from **Project Settings > Database**.
4. Create `server/.env` from `server/.env.example` and replace `YOUR-PASSWORD`.

The project ref is:

```txt
uqyqipfqfsccoudfnkny
```

The Supabase CLI is optional for this app. If installed and authenticated, these commands link the local folder:

```bash
supabase login
supabase init
supabase link --project-ref uqyqipfqfsccoudfnkny
```

## Railway Deployment

### One-Service Deployment

This repository is configured for a single Railway service. Express serves the React build from `client/dist` and the API from `/api`.

1. Create a Railway service from this repository.
2. Keep the root directory as the repository root.
3. Add environment variables:

   ```bash
   NODE_ENV=production
   JWT_EXPIRES_IN=7d
   ```

   The service will boot without database variables so the first Railway deployment can succeed. Add these before using signup, login, projects, or tasks:

   ```bash
   DATABASE_URL=your-production-supabase-postgres-url
   JWT_SECRET=your-32-plus-character-secret
   ADMIN_REGISTRATION_KEY=your-admin-registration-key
   ```

4. Railway will use [railway.json](</C:/Users/aweso/OneDrive/Desktop/Ai planner/railway.json>) automatically:

   ```bash
   npm install --workspaces && npm run build
   npm start
   ```

5. Health check:

   ```bash
   /health
   ```

Railway supplies `PORT`; the API binds to `process.env.PORT` and retries Supabase Postgres connections for cold starts. `/health` stays available even when `DATABASE_URL` is missing, and database-backed API routes return `503` until it is configured.

### Two-Service Deployment

Use this only if you want frontend and backend on separate Railway services.

Backend service:

```bash
Root directory: server
Start command: npm start
```

Frontend service:

```bash
Root directory: client
Build command: npm run build
```

Set frontend env:

```bash
VITE_API_URL=https://your-backend-domain/api
```

Set backend CORS:

```bash
CORS_ORIGIN=https://your-frontend-domain
```

## Access Rules

- Admins can create projects, manage all projects, create tasks, assign project members, and view all users.
- Members can view only projects they belong to and tasks assigned to them.
- Members can update task status only.
- All authorization is enforced in Express middleware/controllers, not only in the UI.
- The first user can register as admin. After that, admin signups require `ADMIN_REGISTRATION_KEY`.

No seed data or mock data is included. Every visible project, task, user, and dashboard value comes from Supabase Postgres.
