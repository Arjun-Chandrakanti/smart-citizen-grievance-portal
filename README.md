# Smart Citizen Grievance Portal

A centralized, full-stack civic grievance redressal portal for citizens, field officers, and administrators with real-time tracking, intelligent complaint classification, and transparent resolution workflows.

## Features

### Public Portal
- **Homepage**: Quick access to **Lodge a Grievance**, **Track Your Grievance**, live aggregate statistics, and the **Officers Directory**.
- **Public Grievance Tracker**: Look up any grievance by Tracking ID to inspect its status, department, area, and chronological timeline.
- **Citizen Guide (`/citizen-guide`)**: Connected four-step timeline explaining how a grievance progresses from submission to verification and feedback.
- **Officers List (`/officers`)**: Searchable, department-filterable directory of designated nodal and field inspection officers.
- **About (`/about`)** and **Contact (`/contact`)**: Portal overview and contact inquiry form backed by the server API.
- **Accessibility & Localization**: Adjustable text sizes (`A-` / `A` / `A+`), skip-to-content navigation, light/dark mode, and multi-language selector.

### Role-Based Portals
- **Citizen Portal**: Dashboard, **Lodge Grievance** (with GPS map picker, evidence photo upload, KNN classification, and duplicate detection), **My Grievances**, **Track Grievance**, and **Feedback**.
- **Officer Portal**: Dashboard, **Assigned Grievances** (status updates, remarks, and resolution evidence uploads), and **Officer Profile**.
- **Admin Portal**: Dashboard, **Officers**, **Departments**, **Categories**, **Grievances** (with assignment and AI-assisted officer recommendations), **Reports**, **Feedback Review**, **Contact Messages**, and **SLA Config**.

### Security & Intelligence
- **Account Status Management**: Tracks `PENDING_VERIFICATION`, `EMAIL_VERIFIED`, `ACTIVE`, `REJECTED`, and `SUSPENDED` states with email verification and password reset workflows.
- **Google Gemini API**: Server-side multilingual chatbot assistance and officer assignment recommendations (`@google/genai`).
- **TF-IDF / KNN Classifier**: Local machine learning pipeline (`server/ml/`) for automated department and category prediction.
- **Duplicate Detection**: Similarity checks to alert citizens before submitting duplicate complaints.

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7, Lucide Icons
- **Backend**: Node.js, Express 4, `tsx`
- **Database & Authentication**: Supabase PostgreSQL & Supabase Auth (`@supabase/supabase-js`)
- **AI & ML**: Google Gemini API (`@google/genai`) + custom TF-IDF / KNN classifier
- **Maps & Location**: Google Maps Platform (`@vis.gl/react-google-maps`)

## Prerequisites

- Node.js 20+ and npm
- A Supabase project with PostgreSQL and Auth enabled
- Optional: Google Gemini API key (for chatbot and AI-assisted assignment)
- Optional: Google Maps Platform API key (for interactive map location picker)

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Fill in your own values in `.env` (never commit `.env` to Git).

3. **Set up the database**
   Apply the SQL schema in `supabase/schema.sql` (and any files under `supabase/migrations/`) to your Supabase PostgreSQL database.

4. **Start the development server**
   ```bash
   npm run dev
   ```
   The application runs on port `3000` (`http://localhost:3000`).

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite development server on port 3000 |
| `npm run build` | Build frontend (`dist/`) and bundle server (`dist/server.cjs`) |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run preview` | Preview the built frontend locally |
| `npm run ml:train` | Retrain the local TF-IDF / KNN complaint classifier |
| `npm run ml:test` | Run KNN classifier verification tests |
| `npm run test:qa` | Run comprehensive QA script |
| `npm run test:duplicate` | Run duplicate detection tests |

## Environment Variables

Defined in `.env.example`:

| Variable | Scope | Description |
| --- | --- | --- |
| `APP_URL` | Server | Base URL of the running application |
| `JWT_SECRET` | Server | Strong secret used to sign server JWT tokens |
| `GEMINI_API_KEY` | Server | Google Gemini API key (kept strictly server-side) |
| `SUPABASE_URL` | Server | Supabase project URL |
| `SUPABASE_ANON_KEY` | Server | Supabase anonymous public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Supabase service-role key (strictly server-side; never expose to client) |
| `VITE_APP_URL` | Client | Public base URL exposed to the Vite frontend |
| `VITE_SUPABASE_URL` | Client | Supabase project URL for client auth |
| `VITE_SUPABASE_ANON_KEY` | Client | Supabase public anon key for client auth |
| `VITE_GOOGLE_MAPS_API_KEY` | Client | Scoped Google Maps JavaScript API key |

## Project Structure

```text
├── index.html                 # HTML entry point & SEO metadata
├── package.json               # Project scripts & dependencies
├── server.ts                  # Express + Vite server entry point
├── server/
│   ├── auth.ts                # Auth & token helpers
│   ├── config.ts              # Server environment configuration
│   ├── db.ts                  # Supabase database layer
│   ├── ml/                    # TF-IDF & KNN classification pipeline
│   ├── routes/                # REST API routes (auth, citizen, officer, admin, public, chat, upload, contact, notifications)
│   └── services/              # AI assignment, complaint validation, duplicate detection
├── src/
│   ├── api/                   # Frontend API client
│   ├── components/            # Layouts, modals, location picker, common UI
│   ├── context/               # Auth, Language, and Theme providers
│   ├── lib/                   # Supabase client setup
│   └── views/                 # Public, Auth, Citizen, Officer, and Admin pages
├── supabase/                  # PostgreSQL schema and migrations
└── public/                    # Static public assets
```

## Security Notes Before Pushing to GitHub

- Ensure `.env` and any local credential files remain excluded via `.gitignore`.
- Never commit `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, `GEMINI_API_KEY`, or private API keys.
- `contact_messages.json` and `public/uploads/*` are excluded via `.gitignore` so runtime submissions and uploaded evidence are not published.
- Before public deployment, set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in your hosting environment and consider removing the public anon compatibility fallback constants from `src/lib/supabase.ts` and `server/config.ts`.
