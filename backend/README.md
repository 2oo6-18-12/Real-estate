# HorizonEstate API

Use Node.js 22.22.2+, 24.15+ or 26+ and npm. Run these commands from the backend directory.

- Install dependencies with `npm ci`.
- To change the default port (5000), copy `.env.example` to `.env` and edit `PORT`.
- Run `npm run dev` for automatic restarts during development.
- Run `npm start` for production.

## Health check

`GET http://localhost:5000/api/health` returns HTTP 200 with this JSON body.

```json
{"status":"ok","service":"HorizonEstate API"}
```

## Layout

- `src/server.js` loads the environment and starts the HTTP listener.
- `src/app.js` configures Express and mounts routes.
- `src/routes/health.routes.js` handles the health check.
- `src/routes/admin.routes.js` protects admin routes using `src/middleware/admin-session.js`.
- `src/services/admin.service.js` checks credentials using scrypt.

## Administrator access

1. Copy `.env.example` to `.env` if the file does not exist.
2. Run `npm run admin:setup` in an interactive terminal. Enter all administrators and paste the resulting private `ADMIN_ACCOUNTS` line into `.env`, replacing the example. The command generates a complete list. Keep it private.
3. Restart the server. Missing or invalid configuration disables login. Run `npm test` to check authentication with temporary credentials.

Use a same-origin client. POST JSON containing `email` and `password` to `/api/admin/auth/login`. The server returns the admin email and role and sets an HttpOnly, SameSite=Strict cookie. Five failed attempts per IP within 15 minutes trigger HTTP 429.

- `GET /api/admin/auth/me` returns the current administrator or HTTP 401.
- `POST /api/admin/auth/logout` revokes the session and returns HTTP 204.

Sessions expire after one hour or on restart. The single-process store holds up to 500 sessions and evicts the oldest when full. Use HTTPS and `NODE_ENV=production` for Secure cookies. Coordinate persistent accounts and shared session storage before scaling beyond one process.

## Agency API

All routes below require the administrator cookie and start with `/api/admin`. Send JSON except for image uploads. Prices are DZD, rent is monthly and area is in square metres.

### Properties

Use `POST /properties` with a body like this one.

```json
{"title":"شقة بوسط المدينة","city":"وهران","type":"apartment","purpose":"sale","price":12500000,"area":90,"rooms":3}
```

Types are `apartment`, `house`, `villa`, `land` and `commercial`. Purpose is `sale` or `rent`. Optional fields include rooms, address, description and status. Status defaults to `available` and accepts `reserved`, `sold` for sales or `rented` for rentals.

- `GET /properties` supports q, city, type, status, purpose, page and limit (maximum 100).
- Use GET, PATCH or DELETE on `/properties/:id`. Deletion removes the property's images and preserves financial records.
- POST one multipart field named `image` to `/properties/:id/images`. The server accepts up to 12 static JPEG, PNG or WebP images per listing, each up to 5 MiB and 25 megapixels. It resizes to fit 1920 × 1920 and stores WebP.
- Use GET or DELETE on `/properties/:id/images/:imageId`. Property responses include an array of image IDs.

### Finance

POST to `/finance/entries` with a positive DZD amount (up to two decimal places), a date and either `commission` or `expense`. Optionally include propertyId and note.

```json
{"kind":"commission","amount":35000,"date":"2026-05-12"}
```

GET `/finance/entries` includes voided records. Correct mistakes with POST `/finance/entries/:id/void` and a new entry. GET `/finance/analytics` reports commissions minus expenses, monthly totals and current inventory. Marking a listing sold or rented creates no commission automatically. Both GET routes accept propertyId and inclusive from/to dates (YYYY-MM-DD). Dates filter financial activity only.

### Search and price comparison

- POST `/insights/search` with `{"query":"شقة للبيع وهران"}` to rank up to ten available listings by weighted keyword matches. Arabic, French and English type and purpose terms are supported. Matches can be partial.
- GET `/insights/estimate/:id` estimates the asking price from three to five available listings in the same city with matching type and purpose and area within 50%. It weights unit prices by proximity in area and room count. HTTP 422 indicates insufficient comparable listings. This model has no validation against completed transactions.

### Local data

The development adapter stores JSON and images under Git-ignored `backend/data/`. Run a single process and keep the directory private. Production mode returns 503 for agency data routes unless `ESTATE_DATA_DIR` is explicitly set. Setting it selects a local directory only. PostgreSQL is selected when DATABASE_URL exists. Real database validation and multi-process session support remain pending. Tests isolate their data in a temporary directory.

See [PostgreSQL, deployment and public tools](INTEGRATION.md) for integrated operation.

## Dashboard and visits

GET /api/admin/stats combines inventory, financial totals, visitors and recent audit activity. POST /api/visits accepts anonymous events. See INTEGRATION.md for full contracts and privacy semantics. Run npm run test:load for a disposable loopback load test, with results in load-results.json.
