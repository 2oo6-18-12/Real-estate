import { readStore } from './services/store.js';
import { imagePath } from './services/images.js';
import visitors from './routes/visitors.js';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import { audit } from './services/audit.js';
import { pool } from './services/postgres.js';
import valuation from './routes/valuation.js';
import catalog from './routes/catalog.js';
import inquiries from './routes/public-inqueries.js';
import chat from './routes/chat.js';
import express from 'express';
import helmet from 'helmet';
import healthRouter from './routes/health.routes.js';
import adminRouter from './routes/admin.routes.js';

const app = express();
app.use(
  helmet({
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", 'data:', 'https://tile.openstreetmap.org', 'https://images.unsplash.com'],
        upgradeInsecureRequests: app.get('env') === 'production' ? [] : null,
      },
    },
    strictTransportSecurity: app.get('env') === 'production',
  })
);

app.use(audit);
app.use(
  '/api',
  cors({
    origin: (origin, cb) =>
      cb(
        null,
        !origin ||
          (process.env.PUBLIC_ORIGINS || '')
            .split(',')
            .includes(origin)
      ),
    credentials: false,
  })
);
app.use(
  '/tools',
  express.static(fileURLToPath(new URL('../../estate-tools/', import.meta.url)))
);
app.use(express.json({ limit: '100kb' }));
app.use('/api/health', healthRouter);
app.use('/api/admin', adminRouter);

app.use('/api/properties', catalog);
app.use(
  '/api/inquiries',
  (req, res, next) => (pool ? next() : res.sendStatus(503)),
  inquiries
);
app.use('/api/valuation', valuation);
app.use('/api/chat', chat);
app.use('/api/visits', visitors);
app.get('/api/property-images/:propertyId/:imageId', async (req, res) => {
  const property = (await readStore()).properties.find(p =>
    (p.id === req.params.propertyId || String(p.publicId) === req.params.propertyId) &&
    p.status === 'available');
  if (!property || !property.images.includes(req.params.imageId)) return res.sendStatus(404);
  res.sendFile(imagePath(req.params.imageId));
});
const root = fileURLToPath(new URL('../../', import.meta.url));
app.use('/Picture', express.static(root + '/Picture'));
app.use('/assets', express.static(root + '/assets'));
app.get(['/','/index.html','/admin-login.html','/admin-dashboard.html','/properties.html','/for-sale.html','/for-rent.html','/contact.html','/property-details.html','/script.js','/data.js','/style.css'], (req,res) => {
  res.sendFile(req.path === '/' ? 'index.html' : req.path.slice(1), {root});
});
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status =
    error.code === '23505'
      ? 409
      : error.code === '22003'
        ? 400
        : error.status >= 400 && error.status < 600
          ? error.status
          : 500;
  res
    .status(status)
    .json({
      error:
        status === 409
          ? 'Record conflict'
          : status < 500
            ? 'Invalid request'
            : 'Service unavailable',
    });
});
export default app;
