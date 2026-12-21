# HorizonEstate integration

## Shared data

Use Node 22.22.2+, PostgreSQL 14+ and a Python installation with binary wheels for the packages in ml/requirements.txt. The team provisions the original public schema. From backend run `npm ci`, configure DATABASE_URL in .env, then `node scripts/migrate.js`. The additive migration can run again. The server selects PostgreSQL when DATABASE_URL exists. A connection failure returns an error and never redirects writes to local JSON.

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

I-Cheng Yeh's [Real Estate Valuation dataset](https://doi.org/10.24432/C5J30W) covers Xindian District, New Taipei City, Taiwan, 2012–2013 (CC BY 4.0). Target is 10,000 TWD per ping (about 3.3 m²). The independent valuation tool returns TWD per ping. It has no Algerian training observations or total-property targets. Features are building age, metro distance in metres, nearby convenience-store count and coordinates. The model drops missing/duplicate rows, removes row IDs, and holds out the latest transaction dates together. A training-set mean provides the baseline. See ml/metrics.json for held-out error in original units and R². There is no individual appraisal guarantee.

From backend in PowerShell:

```powershell
py -m venv ml/.venv
ml/.venv/Scripts/python -m pip install -r ml/requirements.txt
ml/.venv/Scripts/python ml/fetch.py
ml/.venv/Scripts/python ml/model.py train
npm start
```

Use /tools/valuation.html after signing in. POST /api/admin/valuation calls a Python subprocess with a timeout. ML_PYTHON can point to another prepared interpreter. Only load trusted, locally trained forest.joblib files. /api/admin/insights/estimate/:id remains the separate comparable-listing estimator.
