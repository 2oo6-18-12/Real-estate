# HorizonEstate

HorizonEstate is a full-stack web platform for a real estate agency in Algeria. Visitors browse properties for sale and for rent, see them on a map, and send visit requests. The agency manages its properties, requests, and finances from a private dashboard.

University project, group G4, Web Development, Computer Science Department, Amar Telidji University of Laghouat.

**Online version:** https://horizonestate.vercel.app/

The first page can take about one minute to show the properties, because the API server sleeps when nobody uses it.

## Contents

- [Features](#features)
- [Technologies](#technologies)
- [Project structure](#project-structure)
- [Installation](#installation)
- [Environment variables](#environment-variables)
- [API endpoints](#api-endpoints)
- [Database](#database)
- [Price valuation model](#price-valuation-model)
- [Tests](#tests)
- [Deployment](#deployment)
- [Team](#team)
- [Future work](#future-work)
- [Credits](#credits)

## Features

**Visitors**

- Catalog with filters by location, type, and price, and sorting
- Property details with photos, features, and a visit request form
- Map of the properties
- Property assistant that understands a sentence in Arabic, French, or English
- Investment calculator and price valuation
- Website in English, French, and Arabic, with a light and a dark theme

**Agency admins**

- Login with sessions of 8 hours and logout
- Adding, editing, and deleting properties with their photos
- Inbox for visit requests, questions, and messages
- Commissions, expenses, net income, and monthly reports in Algerian dinars (DZD)
- Visitor statistics, activity log, and management of the admin accounts

## Technologies

| Layer | Technology |
|---|---|
| Server | Node.js, Express.js 5 |
| Database | PostgreSQL |
| Front-end | HTML, CSS, JavaScript |
| Security | JWT, bcrypt, Zod |
| Photos | Multer, Sharp |
| Map and charts | Leaflet with OpenStreetMap, Chart.js |
| Smart search | Google Gemini, with a local search as a fallback |
| Valuation model | Python |
| Hosting | Vercel (pages), Render (API), Supabase (database and photos) |

## Project structure

```text
frontend/      Public pages and admin dashboard
src/
  config/      Database connection and migrations
  middleware/  Login check, upload, rate limit, activity log, errors
  routes/      API routes
  services/    Search, commissions, photo storage
  sql/         Schema and migrations
  app.js       Express application
  server.js    Server start
ml/            Synthetic data, training script, and model
scripts/       Build, migration, and test scripts
seeds/         First admin account and demo data
render.yaml    Render configuration
vercel.json    Vercel configuration
```

## Installation

Requirements:

- Node.js 24.15 or later in version 24, or version 26
- PostgreSQL 14 or later, with its command-line tools on PATH

Run the commands in Windows PowerShell.

**1. Download the project**

```powershell
git clone https://github.com/2oo6-18-12/Real-estate.git
cd Real-estate
npm.cmd ci
```

**2. Create the database**

```powershell
createdb -h 127.0.0.1 -U postgres horizonestate
```

**3. Create the .env file**

```powershell
Copy-Item .env.example .env
notepad .env
```

Write your PostgreSQL user and password in `DATABASE_URL`. If the password contains special characters, URL-encode them. Save the file, then generate the secret key:

```powershell
node -e "const fs=require('node:fs'),crypto=require('node:crypto');const env=fs.readFileSync('.env','utf8');fs.writeFileSync('.env',env.replace(/^JWT_SECRET=$/m,'JWT_SECRET='+crypto.randomBytes(48).toString('hex')))"
```

**4. Create the tables**

```powershell
npm.cmd run migrate
```

**5. Add demo data (optional)**

This adds sample properties, visits, and expenses. Do not run it on a database with real agency data.

```powershell
npm.cmd run seed
```

**6. Create the first admin**

The password must have at least 15 characters.

```powershell
$env:ADMIN_EMAIL = Read-Host 'New admin email'
$env:ADMIN_PASSWORD = [Net.NetworkCredential]::new('',(Read-Host 'New password' -AsSecureString)).Password
try { npm.cmd run seed:admin } finally { Remove-Item Env:ADMIN_PASSWORD, Env:ADMIN_EMAIL }
```

**7. Start the server**

```powershell
npm.cmd start
```

- Website: http://localhost:5000/
- Admin login: http://localhost:5000/admin-login.html

The server also applies new migrations each time it starts. Back up an existing database and the `uploads/` folder before updating the project.

## Environment variables

| Variable | Required | Use |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection |
| `JWT_SECRET` | Yes | Secret key of the login tokens, at least 32 characters |
| `PORT` | No | Server port, 5000 by default |
| `DB_SSL` | Online | `true` for a secure connection to the database |
| `DB_CA_CERT` | No | Certificate of the database provider, if needed |
| `GEMINI_API_KEY` | No | Smart search. When it is empty, the local search is used |
| `SUPABASE_URL` | Online | Supabase project for the photos. When it is empty, photos are saved in `uploads/` |
| `SUPABASE_SERVICE_ROLE_KEY` | Online | Server key for the photo storage |
| `SUPABASE_STORAGE_BUCKET` | No | Photo bucket, `property-images` by default |
| `FRONTEND_URL` | Online | Address of the website allowed to call the API |
| `PUBLIC_API_ORIGIN` | Vercel | Address of the API, used when building the pages |
| `TRUST_PROXY_HOPS` | Online | `1` behind the Render proxy |

Never commit the `.env` file.

## API endpoints

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /api/health` | Public | Server status |
| `GET /api/properties` | Public | Available properties, with filters |
| `GET /api/properties/:id` | Public | One property |
| `POST /api/inquiries` | Public | Visit request, question, or contact message |
| `POST /api/chat` | Public | Property assistant and smart search |
| `POST /api/valuation` | Public | Price estimate from the trained model |
| `POST /api/analytics/visit` | Public | Count one visitor for the day |
| `POST /api/admin/login` | Public | Login |
| `POST /api/admin/logout` | Admin | Logout |
| `POST /api/admin/accounts` | Admin | Add an admin account |
| `DELETE /api/admin/accounts/:id` | Admin | Remove an admin account |
| `POST /api/properties` | Admin | Add a property |
| `PUT /api/properties/:id` | Admin | Edit a property |
| `DELETE /api/properties/:id` | Admin | Delete a property |
| `GET /api/inquiries` | Admin | Inbox |
| `PATCH /api/inquiries/:id` | Admin | Change the status of a request |
| `GET /api/admin/stats` | Admin | Net income, monthly reports, deals, and visitors |
| `GET /api/admin/estimate` | Admin | Price suggestion from similar listings |
| `GET /api/admin/expenses` | Admin | List of expenses |
| `POST /api/admin/expenses` | Admin | Add an expense |
| `POST /api/admin/expenses/:id/void` | Admin | Cancel an expense and keep its history |
| `GET /api/admin/activity` | Admin | Last 100 logins and changes |

Admin routes need the header `Authorization: Bearer <token>`.

## Database

| Table | Content |
|---|---|
| `properties` | Properties, prices, positions, and photo links |
| `inquiries` | Visit requests, questions, and messages |
| `admins` | Admin accounts |
| `admin_sessions` | Open admin sessions |
| `analytics` | Daily visitors, views, and requests |
| `he_finance` | Commissions and expenses |
| `he_audit` | Activity log |

- When a property is marked as sold or rented with a commission, the commission is recorded automatically. If the deal is changed or reopened, the old record is cancelled but stays in the history.
- Net income = commissions - expenses.
- A property with inquiries or a closed deal cannot be deleted.

## Price valuation model

The model uses 12,000 synthetic records from six wilayas, with one log-linear regression for sale and one for monthly rent.

| Model | Test records | Mean absolute error (DZD) | R² |
|---|---:|---:|---:|
| Sale | 899 | 2,814,297 | 0.918 |
| Monthly rent | 902 | 8,924 | 0.922 |

These results describe synthetic data only. The accuracy on the real Algerian market is unknown.

To train the model again with Python 3.11 or later, run this command and restart the server:

```powershell
py ml/train.py
```

## Tests

The tests need Google Chrome and a local PostgreSQL user that can create databases. They create a temporary database and delete it at the end.

```powershell
npm.cmd run lint
$env:TEST_DATABASE_URL = (Get-Content .env | Where-Object { $_ -like 'DATABASE_URL=*' }) -replace '^DATABASE_URL=', ''
try { npm.cmd test } finally { Remove-Item Env:TEST_DATABASE_URL }
node scripts/check-language.cjs
```

They cover login, properties, photos, requests, finance, search, valuation, languages, page layout, and a small load test. Set `TEST_PORT` if port 5127 is already used, and `CHROME_CHANNEL` to `msedge` to use Edge.

## Deployment

1. **Supabase:** create an empty PostgreSQL database and a public bucket named `property-images`. Only the server must be able to write to it.
2. **Render:** create the API service from `render.yaml` and fill in its environment variables. Add `GEMINI_API_KEY` to use Gemini.
3. **Vercel:** import the repository and set `PUBLIC_API_ORIGIN` to the Render address, without `/api`.
4. **Render:** set `FRONTEND_URL` to the exact Vercel address, without a slash at the end.
5. Create the first admin from a trusted computer with `npm.cmd run seed:admin`, connected to the online database.
6. Check `/api/health` and `/api/properties` on the Render address.

Do not put database or admin passwords in Vercel.

## Team

| Member | Main work |
|---|---|
| Issaad Oussama | Database, public API, integration of the website and dashboard, first prototype, and local tests |
| Berrezga Mohamed Sadek | Front-end JavaScript: catalog, search, filters, forms, and connection to the API |
| Bouhadiba Nasroddin | Back-end, authentication, financial system, smart search, valuation model, translation, and deployment |
| Fodeili Abdesselam | Structure and styling of the catalog pages |
| Younsi Oussama Abd Eltawab | Structure and styling of the main pages, animations, and GitHub repository |
| Allout Farouk | Admin dashboard: interface, logic, and charts |

## Future work

- Email notification for each new request
- Different roles for the agency staff
- Mobile application
- Better valuation model, trained with real data from the Algerian market

## Credits

- Maps: OpenStreetMap, with place search by Nominatim
- Sample photos: Unsplash
- Icons: Font Awesome
- Font: Plus Jakarta Sans

The licenses of Leaflet, Font Awesome, and Plus Jakarta Sans are included in the `frontend/` folder.
