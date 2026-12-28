require('dotenv').config();
const express = require('express');
const cors = require('cors');
const propertiesRoutes = require('./routes/properties');
const inqueriesRoutes = require('./routes/inquiries');

const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
if (process.env.TRUST_PROXY_HOPS === '1') app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy':
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' https://nominatim.openstreetmap.org; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  });
  next();
});

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.includes(origin));
    },
  }),
);
app.use(express.json({ limit: '100kb' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'HorizonEstate API' }));

app.use(require('./middleware/activity'));

app.use('/api', require('./routes/dashboard'));

app.use('/api/properties', propertiesRoutes);
app.use('/api/inquiries', inqueriesRoutes);
app.use('/api/admin', require('./routes/auth'));
app.use('/api/admin', require('./routes/office'));
app.use('/api/valuation', require('./routes/valuation'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/analytics', require('./routes/analytics'));

app.get('/vendor/chart.js', (req, res) =>
  res.sendFile(require('path').join(require.resolve('chart.js'), '../chart.umd.js')),
);
app.use(express.static(require('path').join(__dirname, '../frontend'), { extensions: ['html'] }));
app.use(notFound);
app.use(errorHandler);

module.exports = app;
