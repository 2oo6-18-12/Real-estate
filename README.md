# HorizonEstate 🏡

**HorizonEstate** is a full-stack real estate web platform. Visitors can browse properties for sale and for rent, filter the catalog, view listing details, book visits and send inquiries. Agency staff use a private admin dashboard to manage listings, follow up on leads and track visitors and profits.

> 5-week development program · **November 20 – December 25** · Launch: **December 25**

---

## 📑 Table of Contents

- [Team](#-team)
- [Tech Stack](#-tech-stack)
- [Features](#-features)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Database](#-database)
- [API Reference](#-api-reference)
- [Git Workflow](#-git-workflow)
- [Development Timeline](#-development-timeline)

---

## 👥 Team

### Backend & Database

| Developer | Responsibilities |
|---|---|
| **Oussama** | PostgreSQL schema & database configuration · initial admin seed · API JSON contract · public property catalog & filtering · inquiry / visit request endpoints · CORS & global error handling · production deployment · demo data |
| **Nasro** | GitHub repository & Express.js server setup · admin authentication (bcrypt + JWT) & `verifyAdmin` middleware · admin property CRUD & image uploads (Multer) · dashboard analytics, profit stats & visitor tracking · input validation & API stress-testing |

### Frontend

| Developer | Responsibilities |
|---|---|
| **Mohammed Berezga** | JavaScript logic: API calls, filters, forms, admin dashboard behavior |
| **Allout Farouk** | JavaScript logic: API calls, filters, forms, admin dashboard behavior |
| **Younsi Oussama** | Structure & styling: HTML pages, CSS, layout and responsiveness |
| **Foudili Abdessalam** | Structure & styling: HTML pages, CSS, layout and responsiveness |

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | HTML, CSS, JavaScript (vanilla), `fetch` API |
| **Backend** | Node.js, Express.js |
| **Database** | PostgreSQL (`pg` driver) |
| **Authentication** | bcrypt (password hashing), JSON Web Tokens (JWT) |
| **Image uploads** | Multer, Sharp (photos are resized and saved as WebP in `uploads/`) |
| **Map** | Leaflet with OpenStreetMap |
| **Assistant** | Local search in English, French and Arabic, with optional Gemini |
| **Deployment** | Static hosting (frontend), production server for Express + PostgreSQL |

**Brand:** `#F25C19` (orange), `#18181B` (charcoal), `#F4EFEA` (cream) and `#FFFFFF` (white) · font: Schibsted Grotesk

---

## ✨ Features

### Public website
- Home page with a 5-second auto-sliding hero carousel
- All Properties, For Sale and For Rent pages
- Search filters: listing type, category, price range and location
- Single property details page with image gallery and features
- Visit booking and property information requests
- General "Contact Us" form
- Property map with listing and type filters
- Investment calculator: net yield and time to recover the money
- Property assistant on every page
- Live catalog numbers on the home page
- No public login button: the admin area is hidden

### Admin dashboard (`frontend/admin-login.html`)
- Secure login with JWT
- Manage houses: add (with photo upload), edit and remove listings
- Inquiry inbox with lead status workflow (`new` → `contacted` → `closed`)
- Overview of active listings, closed deals and pending inquiries
- Visitors and profits analytics with charts
- Position of each property chosen on a map, with place search
- Suggested price from 3 to 5 similar listings in the same city
- Agency expenses, and commission minus expenses
- Activity log of logins and changes
- Login limited to 10 attempts every 15 minutes

---

## 📁 Project Structure

```
Horizon-real-estate/
├── frontend/
│   ├── index.html, properties.html, for-sale.html, for-rent.html
│   ├── property-details.html, contact.html, map.html, calculator.html
│   ├── script.js             # Public pages and admin login
│   ├── map.js, calculator.js, assistant.js
│   ├── admin-login.html, admin-dashboard.html
│   ├── admin.js              # Dashboard
│   ├── admin-tools.js        # Map picker, price suggestion, expenses, activity log
│   ├── style.css, admin.css
│   ├── data.js               # Hero slides, and sample listings when the API is offline
│   ├── Picture/              # Logo and tab icon
│   └── vendor/               # Leaflet
├── seeds/
│   └── seedAdmin.js          # Creates the first admin account
├── src/
│   ├── config/
│   │   ├── db.js             # PostgreSQL connection pool
│   │   └── migrate.js        # Runs sql/migrations when the server starts
│   ├── middleware/
│   │   ├── verifyAdmin.js    # JWT protection for admin routes
│   │   ├── upload.js         # Checks, resizes and saves photos
│   │   ├── activity.js       # Writes the activity log
│   │   ├── rateLimit.js      # Limits logins and assistant messages
│   │   └── errorHandler.js   # 404 and error responses
│   ├── routes/
│   │   ├── properties.js     # Public catalog
│   │   ├── inquiries.js      # Visit requests and contact messages
│   │   ├── analytics.js      # Counts visitors
│   │   ├── chat.js           # Property assistant
│   │   ├── auth.js           # Admin login
│   │   ├── dashboard.js      # Admin properties, inquiries and stats
│   │   └── office.js         # Price suggestion, expenses and activity log
│   ├── services/
│   │   └── search.js         # Search used by the assistant
│   ├── sql/
│   │   ├── schema.sql        # Database structure
│   │   └── migrations/       # Later changes to the database
│   └── server.js             # Express entry point
├── uploads/                  # Property photos (created automatically, not in Git)
├── .env.example              # Environment variable template (no secrets)
├── .gitignore
├── package.json
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or later
- [PostgreSQL](https://www.postgresql.org/) 14 or later (pgAdmin optional)
- [Git](https://git-scm.com/)

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/horizon-real-estate.git
cd horizon-real-estate
git checkout dev
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the template and fill in your own values:

```bash
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

See [Environment Variables](#-environment-variables) below.

### 4. Create the database

```bash
createdb -U postgres horizon_real_estate
psql -U postgres -d horizon_real_estate -f src/sql/schema.sql
```

> If `psql` is not recognized on Windows, open the Query Tool of pgAdmin on the new database, paste the content of `schema.sql` and run it.
>
> The files in `src/sql/migrations/` run automatically each time the server starts. They only add what is missing.

### 5. Seed the admin account

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, then run:

```bash
npm run seed:admin
```

The script is safe to run more than once: if the admin already exists, it is skipped. Changing `ADMIN_PASSWORD` later does not change an existing account.

### 6. Start the server

```bash
npm run dev     # development, auto-restart with nodemon
npm start       # production
```

The API runs at `http://localhost:5000`.

### 7. Open the website

In VS Code, right-click `frontend/index.html` and choose **Open with Live Server**. The admin login is `frontend/admin-login.html`.

The address of the page must be listed in `FRONTEND_URL`. If Live Server uses another port, add it there and restart the server.

---

## 🔐 Environment Variables

| Variable | Description | Example |
|---|---|---|
| `PORT` | Port the API listens on | `5000` |
| `DB_HOST` | PostgreSQL host (local) | `localhost` |
| `DB_PORT` | PostgreSQL port (local) | `5432` |
| `DB_NAME` | Database name (local) | `horizon_real_estate` |
| `DB_USER` | Database user (local) | `postgres` |
| `DB_PASSWORD` | Database password (local) | — |
| `DATABASE_URL` | Full connection string (**production only**; overrides the `DB_*` values) | `postgres://user:pass@host:5432/db` |
| `ADMIN_EMAIL` | Initial admin email used by the seed | `admin@horizonestate.com` |
| `ADMIN_PASSWORD` | Initial admin password used by the seed | — |
| `JWT_SECRET` | Secret key used to sign admin tokens | long random string |
| `FRONTEND_URL` | Pages allowed to call the API (CORS), separated by commas | `http://127.0.0.1:5500,http://localhost:5500` |
| `PUBLIC_API_URL` | Public address of the API, used in photo links (**production only**) | `https://api.example.com` |
| `GEMINI_API_KEY` | Optional. When it is set, assistant messages are sent to Google Gemini | — |
| `GEMINI_MODEL` | Optional Gemini model | `gemini-2.5-flash` |

> ⚠️ **Never commit `.env`.** It is listed in `.gitignore`. Only `.env.example` (without values) belongs in the repository.

---

## 🗄 Database

PostgreSQL database with six tables. The full specification is in the *HorizonEstate PostgreSQL Database Specification* document, and the SQL is in `src/sql/schema.sql`.

| Table | Purpose |
|---|---|
| `admins` | Agency staff accounts (`full_name`, unique `email`, bcrypt `password_hash`) |
| `properties` | Property catalog: sale or rent, category, price, rooms, area, location, map position, `images[]`, `features[]`, status |
| `inquiries` | Visit bookings, property questions and general contact messages |
| `analytics` | One row per day: visitors, property views, inquiries received and daily profit |
| `he_finance` | Agency expenses (removed entries are kept and marked) |
| `he_audit` | Activity log of the dashboard |

### Relationships

```
properties (1) ──────< (0..*) inquiries
                 property_id  →  properties.id   (ON DELETE CASCADE)
                 NULL property_id = general "Contact Us" message
```

### Business rules enforced by the database

- **Sale vs. rent:** `listing_type = 'sale'` requires `rent_period` to be `NULL`. `listing_type = 'rent'` requires a `rent_period` (`daily`, `monthly` or `yearly`).
- **Inquiry type:** `visit` and `info` inquiries must reference a property. `general` inquiries must not.
- **Allowed values:**
  - `property_category`: `house`, `apartment`, `villa`, `land`, `commercial`
  - `properties.status`: `available`, `pending`, `sold`, `rented`
  - `inquiries.status`: `new`, `contacted`, `closed`
- **One analytics row per day:** `record_date` is unique, and counters are updated with an atomic `UPSERT`.
- **No negative values:** prices, profits, room counts, area and analytics counters are all checked.

> 🔒 `properties.profit_amount` is **confidential**. Public endpoints never return it; they select an explicit list of public columns instead of `SELECT *`.

---

## 📡 API Reference

Base URL: `http://localhost:5000/api`

### Response format

Every endpoint returns the same JSON shape:

```json
// Success
{ "success": true, "data": { } }

// Success (list)
{ "success": true, "count": 2, "data": [ ] }

// Error
{ "success": false, "message": "Property not found" }
```

| Status code | Meaning |
|---|---|
| `200` / `201` | Success / created |
| `400` | Invalid input (e.g. a non-numeric price or a bad ID) |
| `401` | Missing or invalid admin token |
| `404` | Resource not found |
| `422` | Not enough similar listings to suggest a price |
| `429` | Too many logins or assistant messages |
| `500` | Server error |

### Public endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/properties` | List available properties (with filters) |
| `GET` | `/properties/:id` | Get one property's details |
| `POST` | `/inquiries` | Send a visit request, property question or contact message |
| `POST` | `/chat` | Ask the property assistant: `{ "message": "apartment for rent in Oran" }` |
| `POST` | `/analytics/visit` | Count one visitor for today |
| `GET` | `/uploads/:file` | Property photo |

#### `GET /properties`: query parameters

| Parameter | Maps to | Example |
|---|---|---|
| `type` | `listing_type` | `sale`, `rent` |
| `category` | `property_category` | `villa` |
| `minPrice` | `price >=` | `100000` |
| `maxPrice` | `price <=` | `500000` |
| `beds` | `bedrooms >=` | `3` |
| `location` | `location` (partial, case-insensitive) | `Oran` |

Example:

```
GET /api/properties?type=sale&category=villa&minPrice=100000&beds=3&location=Oran
```

#### `POST /inquiries`: request body

```json
{
  "property_id": 1,
  "client_name": "Amine B.",
  "client_email": "amine@example.com",
  "client_phone": "+213 555 12 34 56",
  "inquiry_type": "visit",
  "preferred_date": "2026-12-28",
  "message": "I would like to visit this house on Saturday morning."
}
```

For a general "Contact Us" message, use `"inquiry_type": "general"` and omit `property_id`.

### Admin endpoints 🔒

Require the header `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/admin/login` | Log in and receive a JWT *(public)* |
| `GET` | `/properties` | With a token: every property and status, with `profit_amount` |
| `POST` | `/properties` | Add a property (with image upload) |
| `PUT` | `/properties/:id` | Update a property (new photos replace the old ones) |
| `DELETE` | `/properties/:id` | Delete a property (its inquiries are deleted too) |
| `GET` | `/inquiries` | List inquiries, newest first |
| `PATCH` | `/inquiries/:id` | Change the status: `new`, `contacted` or `closed` |
| `GET` | `/admin/stats` | Dashboard KPIs: profits, listings, deals, visitors |
| `GET` | `/admin/estimate` | Suggest a price from similar available listings |
| `GET` | `/admin/expenses` | List expenses and their total |
| `POST` | `/admin/expenses` | Add an expense: `date`, `amount`, `note` |
| `POST` | `/admin/expenses/:id/void` | Remove an expense from the list |
| `GET` | `/admin/activity` | Last 100 logins and changes |

---

## 🌿 Git Workflow

| Branch | Purpose |
|---|---|
| `main` | Stable, production-ready code (launch version) |
| `dev` | Integration branch: everyone merges here |
| `feature/<name>` | One branch per task, e.g. `feature/inquiries-endpoint` |

```bash
git checkout dev
git pull
git checkout -b feature/my-task
# ...work...
git add .
git commit -m "Add inquiries endpoint"
git push -u origin feature/my-task
# then open a Pull Request into dev on GitHub
```

**Rules:**
- Each backend developer owns separate route and middleware files, to avoid merge conflicts.
- Run `git status` before every commit and make sure `.env`, `uploads/` and `node_modules/` are not listed.
- **Sunday 15-minute sync:** every Sunday evening, merge working feature branches into `dev` and confirm the week's milestone with the frontend team.

---

## 📅 Development Timeline

| Week | Dates | Backend | Frontend | Milestone |
|---|---|---|---|---|
| **1** | Nov 20 – 26 | Repo & Express setup, PostgreSQL tables, admin seed, API contract | Frontend project setup, Navbar & Footer, Home page + hero carousel, mock JSON | Both servers run locally |
| **2** | Nov 27 – Dec 3 | Admin login (bcrypt + JWT), `verifyAdmin`, property catalog endpoints | PropertyCard & FilterBar, catalog pages, details & Contact pages, hidden admin login | Public pages work on mock data |
| **3** | Dec 4 – 10 | Property CRUD + image uploads, inquiries endpoint | Admin layout & route guard, Manage Houses, dashboard & analytics UI | All screens and endpoints coded |
| **4** | Dec 11 – 17 | Stats & visitor tracking, CORS, error handling, validation | Replace mocks with live API calls, JWT storage, uploads, live charts | **Feature freeze (Dec 17)** |
| **5** | Dec 18 – 25 | Stress-testing, production deployment, demo data | Responsiveness, loading/empty/error states, frontend deployment | **🚀 Launch (Dec 25)** |

**Key dates**
- **December 17:** feature freeze. After this date: only bug fixes, validation, responsiveness and deployment.
- **December 23:** demo data deadline (8–10 realistic listings for sale and rent, plus visitor and profit stats).
- **December 25:** live launch and final presentation.

---

<p align="center">Made with ❤️ by the HorizonEstate team</p>
