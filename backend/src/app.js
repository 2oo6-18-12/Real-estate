import cors from 'cors';
import { fileURLToPath } from 'node:url';
import { audit } from './services/audit.js';
import { pool } from './services/postgres.js';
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
        imgSrc: ["'self'", 'data:', 'https://tile.openstreetmap.org'],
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
          (process.env.PUBLIC_ORIGINS || 'https://2oo6-18-12.github.io')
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
app.use('/api/chat', chat);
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
