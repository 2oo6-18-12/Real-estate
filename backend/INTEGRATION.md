# HorizonEstate integration

## Shared data

Use Node 22.22.2+, PostgreSQL 14+ and a Python installation with binary wheels for the packages in ml/xindian/requirements.txt. The team provisions the original public schema. From backend run `npm ci`, configure DATABASE_URL in .env, then `node scripts/migrate.js`. The additive migration can run again. The server selects PostgreSQL when DATABASE_URL exists. A connection failure returns an error and never redirects writes to local JSON.

The public property list and detail routes GET /api/properties and GET /api/properties/:id use Oussama's snake_case fields and integer IDs in PostgreSQL. Filters are type (sale/rent), category, minPrice, maxPrice, beds and location. Details expose available listings only. POST /api/inquiries follows his client_name, client_email, client_phone, inquiry_type, property_id, preferred_date and message contract and records activity in the same transaction. PostgreSQL is required for inquiries.

Admin properties use UUIDs, purpose, type, city, area and rooms, mapped to listing_type, property_category, location, area_sqm and bedrooms. Reserved maps to pending. Rent defaults to monthly on creation. Admin-managed uploads reference local WebP files. Preserve ESTATE_DATA_DIR on durable storage. Public legacy image references and existing profit_amount, features and bathrooms survive edits. Deleting a property linked to inquiries returns 409. Coordinates use latitude, longitude and coordinatesVerified; mark verification only after confirming the physical location.

For existing local JSON records back up the source directory and database, review possible duplicates, then explicitly run `node scripts/import-local.js`. Import is one transaction and rejects existing UUIDs. Existing ledger history in profit_amount or analytics.daily_profit needs reconciliation with Oussama before importing historical commissions. No automatic posting. POST /api/admin/finance/entries accepts an eventId UUID for stable commission retries. Without one, the fallback uses property, date and amount. A repeated active commission returns 409. Use distinct stable event IDs for separate commissions.

## Administration and hosting

Run `npm start` from backend. Serve Express behind HTTPS. Production requires NODE_ENV=production. Keep the process single-instance while using process-local session revocation and throttling. Configure the proxy to preserve client IPs with a trusted proxy configuration appropriate to the deployment. Use a private PostgreSQL connection and keep upload backups. Public GitHub Pages files are static. Deploy backend separately and set apiOrigin in estate-tools/config.mjs on the public deployment. Admin tools should be hosted by Express at /tools/ with same-origin cookies and a blank apiOrigin. Set PUBLIC_ORIGINS to a comma-separated allowlist of public HTTPS origins.

Existing database administrators can authenticate using bcrypt hashes; confirm historical password encoding with Oussama. ADMIN_ACCOUNTS supports locally provisioned scrypt identities. A database email match takes precedence. JWT cookies expire after an hour and use a process-generated signing key; logout and restart revoke sessions. Open /tools/login.html for admin tools. GET /api/admin/security returns up to 100 recent events. Audit metadata omits request bodies, tokens and IPs. Configure retention appropriate to the deployment.

## Public tools

Use estate-tools/chat.html directly or embed it in a same-origin iframe with a descriptive title. POST /api/chat accepts message and optional filters (city, budget in DZD, rooms, type, purpose). Gemini parses intent. Visible recommendations come exclusively from available database rows. Missing credentials, timeout, quota or invalid model output activate keyword search. Structured filters remain active in both modes. Brief search messages are sent to Google only when GEMINI_API_KEY is configured. GEMINI_MODEL can override the model.

Map and calculator are standalone GitHub Pages files. The map renders verified coordinates only; city-only entries appear in the list. Leaflet uses standard OpenStreetMap tiles with attribution, normal browser caching and no bulk/offline fetching. Retain browser Referer and review the [tile service policy](https://operations.osmfoundation.org/policies/tiles/) when deploying. The standalone calculator computes rent after vacancy, subtracts annual expenses, divides both yields by acquisition cost including fees, and displays payback only for positive net income.

## Valuation

I-Cheng Yeh's [Real Estate Valuation dataset](https://doi.org/10.24432/C5J30W) covers Xindian District, New Taipei City, Taiwan, 2012–2013 (CC BY 4.0). Target is 10,000 TWD per ping (about 3.3 m²). The independent valuation tool returns TWD per ping. It has no Algerian training observations or total-property targets. Features are building age, metro distance in metres, nearby convenience-store count and coordinates. The model drops missing/duplicate rows, removes row IDs, and holds out the latest transaction dates together. A training-set mean provides the baseline. See ml/xindian/metrics.json for held-out error in original units and R². There is no individual appraisal guarantee.

From backend in PowerShell:

```powershell
py -m venv ml/.venv
ml/.venv/Scripts/python -m pip install -r ml/xindian/requirements.txt
ml/.venv/Scripts/python ml/xindian/fetch.py
ml/.venv/Scripts/python ml/xindian/model.py train
npm start
```

Use /tools/xindian.html after signing in. POST /api/admin/valuation/xindian calls a Python subprocess with a timeout. ML_PYTHON can point to another prepared interpreter. Only load trusted, locally trained forest.joblib files. /api/admin/insights/estimate/:id remains the separate comparable-listing estimator.

## Dashboard contract and visitor tracking

GET /api/admin/stats requires the admin cookie. Optional from and to are real YYYY-MM-DD dates in UTC, ordered and at most 366 days apart. Defaults cover today and the prior 29 days. The response has range, properties, pendingInquiries, finance, visitors and recentActivity.

properties contains total, available, sold, rented, sale and rent counts for current inventory. pendingInquiries is the current count with status new, or null when PostgreSQL is unavailable. finance reuses the existing analytics calculation and contains currency, revenue (commissions), expenses, profit, monthly and inventory. Voided records are excluded. Dates filter finance entries and visitor events; inventory and pending inquiries are current snapshots.

visitors contains from, to, visits, propertyViews, estimatedUniqueSessions, daily and mostViewedProperties. Daily rows contain date, visits, propertyViews and estimatedUniqueSessions. Top properties contain the canonical admin propertyId and views. recentActivity includes at, resource, method, status and actor from up to the latest 100 audit events, filtered by the requested dates. All financial and activity data require authentication.

POST /api/visits accepts kind visit with sessionId (UUID), or kind property_view with sessionId and propertyId (UUID or positive public integer ID). Unknown/unavailable properties return 404. The server assigns UTC dates and canonical property UUIDs. First accepted events return 201 with accepted true; duplicates return 200 with accepted false. Invalid input returns 400; more than 60 requests per IP per minute returns 429. IPs are used only by the process-local throttle and never stored in analytics.

A visit is one submitted site-entry event per anonymous session per UTC day. A property view is one distinct property viewed per session per day, so repeated reloads are deduplicated. Estimated unique sessions count distinct session/day pairs, including view-only sessions. These metrics estimate browser sessions, not people or raw page loads. Client-controlled identifiers and rate limits cannot eliminate deliberate fabricated traffic.

estate-tools/tracking.mjs exports trackVisit(). After the site's consent decision, call trackVisit() for a site visit and trackVisit(propertyId) on a property detail page. The helper uses a random daily UUID in sessionStorage, rotates each UTC day and sends no credentials, URL, referrer or personal fields. It returns false when storage or network is unavailable. The frontend team decides integration points. No existing team page was changed.

Persistence uses the independent he_visit_events table with a composite uniqueness constraint and parameterized INSERT ON CONFLICT, or visitors.json in the configured local directory. Existing local estate.json records need no conversion. The additive migration leaves the original analytics table unchanged. Set a retention policy for session identifiers before deployment; current storage retains recorded history.

## Frontend authentication integration

Serve admin pages on the Express origin. POST /api/admin/auth/login with JSON email/password and credentials same-origin. A 200 response contains admin email and role and sets an HttpOnly cookie. GET /api/admin/auth/me verifies the session. POST /api/admin/auth/logout returns 204 and revokes it. A 401 means redirect to login; 429 means wait before retrying. No bearer token is returned.

Sessions expire after one hour and on server restart. Production cookies use Secure, SameSite=Strict, Path=/ and the __Host- prefix. Public CORS origins do not enable cross-origin admin login. Existing main script.js needs the frontend team's update from /api/admin/login, localStorage tokens and its missing dashboard redirect. Keep the backend cookie contract.

Session implementation was reviewed against the [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). This was a source/configuration review and local functional testing; production proxy and HTTPS behavior remain deployment checks.

## Images and database prerequisites

Local managed images are available at GET /api/property-images/:propertyId/:imageId only for available listings and associated image IDs. propertyId accepts an admin UUID or a public integer. Local catalog responses supply relative image URLs. Resolve relative URLs against the backend origin. Oussama's PostgreSQL catalog preserves its legacy images contract; coordinate conversion of managed UUID references with his frontend/API work.

Uploads accept a declared JPEG/PNG/WebP MIME type and validate actual decoded content, a 5 MiB size cap, 25 MP cap and static images. Files are randomly named, resized and converted to WebP. Existing upload failure cleanup and deletion are retained. Back up ESTATE_DATA_DIR, including images. Cloudinary remains a team decision and has no configured or tested adapter.

PostgreSQL prerequisites include public.properties with the fields used in public-properties.js and postgres.js, public.admins(email,password_hash), public.inquiries with status new and the public inquiry fields, and public.analytics with unique record_date and inquiries_received. Apply integration.sql through scripts/migrate.js after the original schema. Its independent he_visit_events table needs no changes to Oussama's tables. Database-backed migration, uniqueness and persistence are still unverified because no development database was available.

## Verification completed December 21, 2026

Four Node test cases cover existing agency operations plus visitor duplicates, dashboard totals, voided finance records, authorization, invalid input, local fallback and missing model runtime. The optional TEST_VALUATION=1 run tests the trained model through authenticated HTTP. Public images are tested for available and sold listings.

Run npm run test:load from backend. It starts a disposable loopback instance with local JSON, synthetic credentials and no DATABASE_URL or Gemini key. It sends 230 requests at concurrency four across health, catalog, filters, protected stats, search, expected errors and visit throttling. Results and latency percentiles are in load-results.json. This measures the local adapter only.

The trained model and metrics are preserved. Training uses random_state 42, 200 trees and a chronological split at the 80th percentile transaction date, holding equal dates together (286 train, 128 test). It reports MAE 5.119 and RMSE 7.006 in original 10,000 TWD/ping units. Dataset source and CC BY 4.0 license were verified with [UCI](https://archive.ics.uci.edu/dataset/477/real+estate+valuation+data+set). Predictions return TWD/ping and have no Algerian calibration. Follow the existing Python setup commands above to reproduce training. No Gemini key is configured in this workspace; local fallback was tested.

The Xindian Random Forest endpoint is independent of the synthetic DZD demonstration at /tools/valuation.html. Local startup supports the local data adapter; inquiries and account administration require DATABASE_URL. Run npm run migrate before npm start. The admin setup command writes a bcrypt credential directly into PostgreSQL.
