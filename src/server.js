require('dotenv').config();
const express = require('express');
const cors = require('cors');
const propertiesRoutes = require('./routes/properties');
const inqueriesRoutes = require('./routes/inquiries')

const { notFound, errorHandler } = require('./middleware/errorHandler');
const migrate = require('./config/migrate');
const app = express();


const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error('Not allowed by CORS'));
    },
  })
);
app.use(express.json());

app.use(require('./middleware/activity'));

app.use('/api', require('./routes/dashboard'));

app.use('/api/properties', propertiesRoutes);
app.use('/api/inquiries',inqueriesRoutes)
app.use('/api/admin', require('./routes/auth'));
app.use('/api/admin', require('./routes/office'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/analytics', require('./routes/analytics'));


app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
migrate()
  .catch((err) => console.error('Database update failed:', err.message))
  .finally(() =>
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`))
  );