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
| **Nasro** | GitHub repository & Express.js server setup · admin authentication (bcrypt + JWT) & `verifyAdmin` middleware · admin property CRUD & image uploads (Multer / Cloudinary) · dashboard analytics, profit stats & visitor tracking · input validation & API stress-testing |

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
| **Image uploads** | Multer, Cloudinary |
| **Deployment** | Static hosting (frontend), production server for Express + PostgreSQL |

**Brand colors:** `#FF6600` (orange) and `#FFFFFF` (white)

---

## ✨ Features

### Public website
- Home page with a 5-second auto-sliding hero carousel
- All Properties, For Sale and For Rent pages
- Search filters: listing type, category, price range, bedrooms and location
- Single property details page with image gallery and features
- Visit booking and property information requests
- General "Contact Us" form
- No public login button: the admin area is hidden

### Admin dashboard (`/admin`)
- Secure login with JWT
- Manage houses: add (with photo upload), edit and remove listings
- Inquiry inbox with lead status workflow (`new` → `contacted` → `closed`)
- Overview of active listings, closed deals and pending inquiries
- Visitors and profits analytics with charts

---

## 📁 Project Structure

```
Horizon-real-estate/
├── seeds/
│   ├── seedAdmin.js          # Creates the initial admin account
│   └── demoData.js           # 8–10 demo listings for the presentation
├── src/
│   ├── config/
│   │   └── db.js             # PostgreSQL connection pool
│   ├── middleware/
│   │   ├── verifyAdmin.js    # JWT protection for admin routes
│   │   └── upload.js         # Multer / Cloudinary image uploads
│   ├── routes/
│   │   ├── properties.js     # Public catalog (GET list + details)
│   │   ├── properties.admin.js # Admin CRUD (POST / PUT / DELETE)
│   │   ├── inquiries.js      # Visit requests & contact messages
│   │   ├── auth.js           # Admin login
│   │   └── analytics.js      # Dashboard stats & visitor tracking
│   ├── sql/
│   │   ├── schema.sql        # Database structure (tables, constraints, indexes)
│   │   └── seed.sql          # Optional SQL seed data
│   └── server.js             # Express app entry point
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

> **Note:** `schema.sql` was exported with `pg_dump` and contains `\restrict` / `\unrestrict` lines. Run it with `psql` as shown above. If you use pgAdmin's Query Tool, delete those two lines first.

### 5. Seed the admin account

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, then run:

```bash
node seeds/seedAdmin.js
```

The script is safe to run more than once: if the admin already exists, it is skipped.

### 6. Start the server

```bash
npm run dev     # development, auto-restart with nodemon
npm start       # production
```

The API runs at `http://localhost:5000`.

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
| `CLOUDINARY_CLOUD_NAME` | Cloudinary account name | — |
| `CLOUDINARY_API_KEY` | Cloudinary API key | — |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | — |
| `FRONTEND_URL` | Allowed origin for CORS | `http://localhost:3000` |

> ⚠️ **Never commit `.env`.** It is listed in `.gitignore`. Only `.env.example` (without values) belongs in the repository.

---

## 🗄 Database

PostgreSQL database with four tables. The full specification is in the *HorizonEstate PostgreSQL Database Specification* document, and the SQL is in `src/sql/schema.sql`.

| Table | Purpose |
|---|---|
| `admins` | Agency staff accounts (`full_name`, unique `email`, bcrypt `password_hash`) |
| `properties` | Property catalog: sale or rent, category, price, rooms, area, location, `images[]`, `features[]`, status |
| `inquiries` | Visit bookings, property questions and general contact messages |
| `analytics` | One row per day: visitors, property views, inquiries received and daily profit |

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
| `500` | Server error |

### Public endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/properties` | List available properties (with filters) |
| `GET` | `/properties/:id` | Get one property's details |
| `POST` | `/inquiries` | Send a visit request, property question or contact message |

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
| `POST` | `/properties` | Add a property (with image upload) |
| `PUT` | `/properties/:id` | Update a property |
| `DELETE` | `/properties/:id` | Delete a property (its inquiries are deleted too) |
| `GET` | `/inquiries` | List inquiries, newest first |
| `GET` | `/admin/stats` | Dashboard KPIs: profits, listings, deals, visitors |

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
- Run `git status` before every commit and make sure `.env` and `node_modules/` are not listed.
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
