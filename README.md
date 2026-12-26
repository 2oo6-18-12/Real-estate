# HorizonEstate

Real estate website and Express API for listings, agency management and investment tools. This branch contains Nasro's backend, standalone tools and the public frontend synchronized from main.

## Team responsibilities

The allocation below preserves team credits. Cloudinary, visitor tracking and dashboard work remain planned or pending integration.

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

## Implemented technologies and features

HTML, CSS and vanilla JavaScript frontend. Node.js, Express, pg, Zod, Multer and Sharp backend. PostgreSQL integration and local JSON development storage. bcrypt database passwords, scrypt local accounts and JWT session cookies. Uploads use local WebP storage. Python, pandas and scikit-learn provide experimental Taiwan valuation in TWD per ping.

Implemented APIs cover property CRUD, uploads, finance entries and analytics, comparable-listing estimates, catalog, inquiries, optional Gemini search and audit events. Standalone tools include map, calculator, chat, details, login, security events and valuation. Protected dashboard statistics and privacy-conscious visitor tracking are implemented. The frontend dashboard and lead-status workflow remain team integration tasks. Four tests, including authenticated valuation, pass locally. PostgreSQL and production deployment remain unverified.

## Structure

- backend/src contains server, routes, middleware and storage adapters.
- backend/scripts contains admin setup, migration and import.
- backend/sql contains the additive integration migration.
- backend/test contains automated tests.
- backend/ml contains model training and metrics.
- estate-tools contains standalone frontend tools.
- index.html, style.css and Picture contain this branch's original frontend.

## Setup and environment

Use Node.js 22.22.2+, 24.15+ or 26+. From backend run npm ci. Copy backend/.env.example to backend/.env. Run npm run admin:setup and paste its output only into the private .env. Run npm run dev, npm start or npm test as appropriate.

The server defaults to port 5000. GET /api/health checks availability. Open /tools/login.html for the tools.

Actual environment names are PORT, NODE_ENV, ADMIN_ACCOUNTS, ESTATE_DATA_DIR, DATABASE_URL, PUBLIC_ORIGINS, GEMINI_API_KEY, GEMINI_MODEL and ML_PYTHON. Root .env.example mirrors the backend template. Startup reads .env from the backend working directory.

## Database

Without DATABASE_URL, development uses backend/data. Inquiries require PostgreSQL. Obtain the original schema and seeds from Oussama before running node scripts/migrate.js from backend. This migration extends existing properties and creates finance/audit storage. Original properties, inquiries, analytics and admin schema creation is absent from this branch and remote main.

Validate integer public IDs, UUID admin IDs, status mappings and historical commissions. Back up and review duplicates before explicitly running node scripts/import-local.js.

## API documentation

Public endpoints include GET /api/properties, GET /api/properties/:id, POST /api/inquiries and POST /api/chat. Admin authentication uses /api/admin/auth/login, /me and /logout under that auth prefix. Protected /api/admin routes provide properties, images, finance/entries, finance/analytics, insights/search, insights/estimate/:id, security and valuation.

See [API payloads and commands](backend/README.md) and [integration, hosting and model setup](backend/INTEGRATION.md).

## Git workflow

main holds production and dev holds integration. backend/nasro and backend/oussama hold backend work. frontend awaits team agreement. Preserve for-sale and existing history. Push matching feature branches and open reviewed PRs into dev. Release through a separate tested PR into main. dev was fast-forwarded to main ecb1b68 and merged into backend/nasro.

## Deployment and integration plan

1. Obtain and test the original PostgreSQL schema on a disposable database.
2. Reconcile authentication and image contracts. Remote main script.js hardcodes localhost:5000, posts to /api/admin/login, expects a localStorage token and redirects to missing admin-dashboard.html. This backend uses /api/admin/auth/login and HttpOnly cookies.
3. Bring frontend changes into dev through review. Public pages are now synchronized locally. README.md integration preserves team credits and implementation details. Backend paths have no overlap with current main. Review Oussama's unpublished endpoints before integration. catalog.js selects one local or PostgreSQL catalog implementation.
4. Configure PUBLIC_ORIGINS and estate-tools/config.mjs for real deployment origins. Serve public frontend statically, Express behind HTTPS and admin tools on the backend origin. Set NODE_ENV=production, preserve upload storage and use one process while session revocation and throttling are process-local.
5. Verify complete user flows, database behavior and production deployment before release.

Owner actions include confirming collaborator access and protecting main with required PRs, one approving review, force pushes disabled and branch deletion disabled. nasrobhd has push and triage access, without admin or maintain.

The existing team schedule targets December 25 launch, December 17 feature freeze and December 23 demo data. Readiness depends on the integration work above.

Dashboard contracts, tracking, authentication and verification results are documented in [backend integration](backend/INTEGRATION.md).

## Current review status ? December 26, 2026

The current working tree includes the public frontend, admin dashboard, baseline PostgreSQL schema and synthetic DZD demonstration. Earlier descriptions of these files as absent are superseded by this status. The original Xindian Random Forest, metrics and training scripts are preserved under backend/ml/xindian. Synthetic DZD estimates have no verified market accuracy.

Four automated suites and syntax checks passed. The isolated local load test sent 230 requests with concurrency four, 200 successful responses, 20 expected validation/authentication failures and 10 expected rate limits, with zero unexpected failures. Results are in backend/load-results.json.

The current baseline and seed changes require database-backed integration review. No development database connection was available for this verification, so the browser/PostgreSQL QA script was not run. Production remains unverified. dev was updated to main 6c870fe. Team review is required before integrating the separate dashboard implementations from main and this branch.
