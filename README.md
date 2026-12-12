# Āhāra — Health & Food Tracking App

Ingredient-aware food tracking with personalised health insights.  
Built with React + TypeScript + Tailwind + Supabase.

---

## Project structure

```
project-root/
├── src/
│   ├── app/
│   │   └── App.tsx                  ← Main app (all views in one file)
│   ├── hooks/
│   │   ├── useAuth.ts               ← Supabase auth state
│   │   └── useAppData.ts            ← Loads profile, logs, foods from DB
│   ├── lib/
│   │   ├── supabase.ts              ← Supabase client
│   │   ├── db.ts                    ← All DB query functions
│   │   └── types.ts                 ← TypeScript interfaces
│   ├── AuthScreen.tsx               ← Login / signup screen
│   ├── styles/
│   │   ├── globals.css
│   │   ├── theme.css
│   │   └── index.css
│   ├── main.tsx                     ← React entry point
│   └── vite-env.d.ts
├── supabase/
│   └── functions/
│       └── delete-account/
│           └── index.ts             ← Edge Function (deploy separately)
├── .env                             ← NOT committed — create manually
├── .env.example                     ← Template for .env
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vite.figma.config.ts
```

---

## Prerequisites

Install these before anything else:

| Tool | Version | Install |
|------|---------|---------|
| Node.js | v18 or higher | https://nodejs.org (download LTS) |
| npm | comes with Node | — |
| Supabase CLI | latest | `npm install -g supabase` |

> **Note:** This project was originally generated with pnpm.  
> We switched to npm. If you see a `pnpm-lock.yaml` file, delete it before running `npm install`.

---

## First-time setup

### 1. Clone or unzip the project

```bash
# If cloning from GitHub
git clone https://github.com/ChanX-AI/nutrivia.git
cd nutrivia

# If unzipping
unzip ahara.zip
cd ahara
```

### 2. Create your .env file

Create a file called `.env` in the project root (same folder as `package.json`):

```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_your_key_here
VITE_SUPABASE_FUNCTIONS_URL=https://your-project-id.supabase.co/functions/v1
```

Where to find these values:
- Go to https://supabase.com → your project
- **Project URL**: Settings → General → copy the Project ID, URL is `https://[ID].supabase.co`
- **Anon key**: Settings → API → copy the `sb_publishable_...` key
- **Functions URL**: same project ID — `https://[ID].supabase.co/functions/v1`

> ⚠️ Never commit `.env` to GitHub. It is already in `.gitignore`.

### 3. Install dependencies

```bash
# Delete pnpm lock file if present
del pnpm-lock.yaml        # Windows
rm pnpm-lock.yaml         # Mac / Linux

# Install all packages
npm install

# Install Supabase client (if not already in package.json)
npm install @supabase/supabase-js
```

### 4. Run the Supabase schema

Go to https://supabase.com → your project → **SQL Editor** → **New query**

Paste the contents of `supabase_stage1_schema.sql` and click **Run**.

This creates these tables:
- `user_profiles`
- `food_logs`
- `activity_logs`
- `user_foods`

Also go to **Authentication → Providers → Email**:
- Turn **Enable Email** ON
- Turn **Confirm email** OFF (for easier testing)

### 5. Deploy the Edge Function (delete account)

```bash
# Login to Supabase CLI
supabase login

# Link to your project (use your actual project ID)
supabase link --project-ref your-project-id

# Deploy the function
supabase functions deploy delete-account
```

Verify it worked: Supabase Dashboard → **Edge Functions** → you should see `delete-account` listed.

### 6. Run the app

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

---

## Running on a new machine (transferring the project)

### What to ZIP — include these

```
src/                        ← all source files
supabase/                   ← edge functions
index.html
package.json
tsconfig.json
vite.config.ts
vite.figma.config.ts
postcss.config.mjs
default_shadcn_theme.css
.env.example                ← template only, NOT .env
.gitignore
guidelines/
```

### What to EXCLUDE from the ZIP

```
node_modules/               ← never zip this (huge, reinstalled via npm install)
.env                        ← contains secret keys, never share
dist/                       ← build output, regenerated
.figma/                     ← Figma Make config, not needed
pnpm-lock.yaml              ← using npm now, delete this
```

### Quick exclude command (Mac / Linux)

```bash
zip -r ahara.zip . \
  --exclude "node_modules/*" \
  --exclude ".env" \
  --exclude "dist/*" \
  --exclude ".figma/*" \
  --exclude "pnpm-lock.yaml" \
  --exclude "*.zip"
```

### Quick exclude command (Windows PowerShell)

```powershell
# From inside the project folder
$exclude = @("node_modules", ".env", "dist", ".figma", "pnpm-lock.yaml")
Get-ChildItem -Exclude $exclude | Compress-Archive -DestinationPath ..\ahara.zip
```

### On the new machine, after unzipping

```bash
cd ahara
npm install
# create .env manually with your Supabase credentials
npm run dev
```

---

## Available scripts

| Command | What it does |
|---------|-------------|
| `npm run dev` | Start dev server at localhost:5173 |
| `npm run build` | Build for production (outputs to `dist/`) |
| `npm run preview` | Preview the production build locally |

---

## Hosting on Vercel (recommended)

### Option A — Connect GitHub repo (auto-deploy)

1. Push your project to GitHub (make sure `.env` is in `.gitignore`)
2. Go to https://vercel.com → New Project → Import from GitHub
3. Set build command: `npm run build`
4. Set output directory: `dist`
5. Add environment variables in Vercel dashboard (Settings → Environment Variables):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SUPABASE_FUNCTIONS_URL`
6. Click Deploy

Every `git push` auto-deploys after this.

### Option B — Manual deploy

```bash
# Install Vercel CLI
npm install -g vercel

# Build the project
npm run build

# Deploy
vercel --prod
```

Follow the prompts. Add the three env variables when asked.

---

## Environment variables reference

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_SUPABASE_URL` | ✅ | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | ✅ | Supabase publishable/anon key |
| `VITE_SUPABASE_FUNCTIONS_URL` | ✅ | Edge Functions base URL |

---

## Supabase setup checklist

- [ ] Schema SQL executed (4 tables created)
- [ ] Email auth enabled
- [ ] Email confirmation disabled (for testing)
- [ ] `delete-account` Edge Function deployed
- [ ] `.env` created with correct values
- [ ] Auth → URL Configuration → add your deployed URL to allowed redirects

---

## Key files explained

| File | Purpose |
|------|---------|
| `src/app/App.tsx` | Entire app — all views, components, risk engine, mock data |
| `src/lib/db.ts` | Every Supabase query — profile, food search, logs, activities |
| `src/lib/supabase.ts` | Supabase client initialisation |
| `src/hooks/useAuth.ts` | Listens to auth state changes, exposes signIn/signUp/signOut |
| `src/hooks/useAppData.ts` | Loads all user data on login, caches profile in localStorage |
| `src/AuthScreen.tsx` | Login and signup form |
| `supabase/functions/delete-account/index.ts` | Edge Function — deletes all user data + auth account |

---

## Troubleshooting

**`npm run dev` fails with Vite error**
→ Delete `node_modules/` and run `npm install` again

**Blank screen after login**
→ Check browser console (F12) for Supabase errors
→ Confirm tables exist in Supabase Table Editor
→ Confirm `.env` has correct values and no trailing spaces

**"Could not find table" errors**
→ Schema SQL was not run. Go to Supabase SQL Editor and run it again.

**Food search returns 0 results**
→ Check that the `foods` table in your Supabase project has data
→ Open browser console and look for `[Āhāra] Searching USDA foods for:` logs

**Delete account button shows error**
→ Edge Function not deployed. Run `supabase functions deploy delete-account`
→ Check `VITE_SUPABASE_FUNCTIONS_URL` is set correctly in `.env`

**pnpm errors on new machine**
→ Delete `pnpm-lock.yaml` and use `npm install` instead of `pnpm install`

---

## Stage progress

- [x] Stage 1 — Auth, Supabase connection, food search, basic logging
- [x] Stage 2 — Persistent logs, activity logger, profile editing, risk insights
- [ ] Stage 3 — AI diary + mood logging, Open Food Facts, health records upload
- [ ] Stage 4 — React Native mobile app, Google Fit / Apple Health sync
