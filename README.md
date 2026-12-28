# HorizonEstate

HorizonEstate serves the Algerian property catalog and agency dashboard from one Express application. The public site, map, assistant, calculator and estimator live in `frontend/`. The API, schema and migrations live in `src/`. PostgreSQL stores agency data. Uploaded images use local WebP files by default.

## Windows PowerShell

Install Node.js 24.15+ or 26+, PostgreSQL 14+ with its command-line tools on PATH, and Chrome for browser tests. Run commands from the project root. The example uses your own local PostgreSQL account with permission to create a database.

```powershell
npm.cmd ci
createdb -h 127.0.0.1 -U postgres horizonestate
Copy-Item .env.example .env
notepad .env
```

Set DATABASE_URL in .env using the database user's URL-encoded password. Leave JWT_SECRET empty until the following command fills it with a new random value. Run this step once for a new installation.

```powershell
node -e "const fs=require('node:fs'),crypto=require('node:crypto');const env=fs.readFileSync('.env','utf8');fs.writeFileSync('.env',env.replace(/^JWT_SECRET=$/m,'JWT_SECRET='+crypto.randomBytes(48).toString('hex')))"
npm.cmd run migrate
npm.cmd run seed
$env:ADMIN_EMAIL = Read-Host 'New admin email'
$env:ADMIN_PASSWORD = [Net.NetworkCredential]::new('',(Read-Host 'New password, 15 characters minimum, 72 bytes maximum' -AsSecureString)).Password
try { npm.cmd run seed:admin } finally { Remove-Item Env:ADMIN_PASSWORD, Env:ADMIN_EMAIL }
npm.cmd start
```

Open [the catalog](http://localhost:5000/) or [agency sign-in](http://localhost:5000/admin-login.html). The optional demo seed creates ten available properties, two closed deals, fictional visits, expenses and daily analytics once. Skip it on an existing agency database. The first administrator is created separately. Additional administrators can be managed from Admin Accounts.

## Operation

- Startup applies the baseline and numbered SQL migrations in a transaction under a PostgreSQL advisory lock. Existing IDs, inquiries and balances are retained. Back up an existing database and its image directory together. Local pictures live in `uploads/`. Optional Supabase storage requires a public bucket, its URL and a server-side service role key.
- Administration uses bcrypt and eight-hour bearer JWTs with revocable database sessions. Signing out invalidates the token. The dashboard edits existing listings using row revisions. Reorder or remove images before saving. Adding pictures appends to the retained gallery.
- Set a property to sold or rented with its commission to record a closing. Edit the amount to correct it or reopen to reverse it. The ledger keeps voided records. Monthly net equals commissions less active expenses. Legacy commissions without a known closing date appear under Undated. Properties with inquiries or closed deals are protected from deletion.
- Browse the map with OpenStreetMap tiles. Location lookup uses Nominatim. With GEMINI_API_KEY blank, the assistant uses local search. With a key, search text goes to Gemini for filter extraction and failures fall back to local ranking.
- The demonstration phone number and email are placeholders. Contact and visit requests appear in Overview. The app records a daily browser visit and counts listing detail views.

## Valuation

Run `py ml/train.py` with Python 3.11+ to regenerate 12,000 synthetic records, feature encoding, separate sale and monthly rent models and metrics. No Python packages are needed. Restart Express to load the new JSON. The synthetic generator covers six wilayas, with one locality per wilaya. A seeded split groups identical feature vectors before fitting, calibration and held-out evaluation. Log-linear regression is compared with a training-median baseline. The 90% intervals use the calibration sample.

| Synthetic holdout | Rows | MAE (DZD) | RMSE (DZD) | R² | Interval coverage |
|---|---:|---:|---:|---:|---:|
| Sale | 899 | 2,814,297 | 4,752,217 | 0.9180 | 88.4% |
| Monthly rent | 902 | 8,924 | 15,092 | 0.9223 | 89.9% |

These educational metrics describe synthetic examples only. Real-market accuracy is unknown. The editor's separate comparable method uses three to five available listings in the same city, category, purpose and rental period.

## Verification

Run against a local PostgreSQL server with database creation rights. The suite creates and drops its own randomly named database and uses a temporary upload directory. It starts a test server on port 5127. Set TEST_PORT if occupied.

```powershell
npm.cmd run lint
npm.cmd audit
$env:TEST_DATABASE_URL = (Get-Content .env | Where-Object { $_ -like 'DATABASE_URL=*' }) -replace '^DATABASE_URL=', ''
try { npm.cmd test } finally { Remove-Item Env:TEST_DATABASE_URL }
node scripts/check-language.cjs
```

The browser suite covers migrations, replay, authentication, public and admin workflows, finance corrections, concurrent edits, media, local search, valuation, responsive layouts, a bounded loopback load check and persistence after restart. It disables Gemini and remote uploads. Set CHROME_CHANNEL to msedge to use Edge.

## Contributors and assets

Oussama contributed the database and public API. Nasro contributed server integration, authentication, dashboard, images and backend tools. Mohammed Berezga and Allout Farouk worked on frontend logic. Younsi Oussama and Foudili Abdessalam contributed layouts and styling. The bundled listing photographs use the original project's Unsplash image references. Font Awesome, Plus Jakarta Sans and Leaflet licenses accompany the assets.

## Split deployment

Use a dedicated empty PostgreSQL database. Do not run demo seeds on an existing database.
Use render.yaml for the Node service. Set DATABASE_URL (TLS, without sslmode parameters),
JWT_SECRET (at least 32 random characters), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
and FRONTEND_URL (exact Vercel origin, no trailing slash). Use a public property-images
bucket with writes restricted to the server. If required, provide DB_CA_CERT using the
database provider's certificate. Configure GEMINI_API_KEY on the server only if enabled.
Server startup applies migrations. Run npm run seed:admin once from a trusted local
environment pointing to this database, using ADMIN_EMAIL and ADMIN_PASSWORD.
Verify GET /api/health, then verify GET /api/properties against the database.

Import the repository root on Vercel. Set PUBLIC_API_ORIGIN to the HTTPS Render origin
without /api. The static build emits dist/ and copies the dashboard chart library.
No database or admin credentials belong in Vercel. Redeploy the frontend when the API
origin changes. Use TRUST_PROXY_HOPS=1 only behind a trusted single-hop proxy.
