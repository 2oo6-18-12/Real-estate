import xindian from './xindian.routes.js';
import office from './office.js';
import stats from './stats.js';
import valuation from './valuation.js';
import { recent } from '../services/audit.js';
import { Router } from 'express';
import properties from './properties.routes.js';
import finance from './finance.routes.js';
import insights from './insights.routes.js';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { authenticate, validEmail } from '../services/admin.service.js';
import {
  endSession,
  requireAdmin,
  startSession,
} from '../middleware/admin-session.js';

const router = Router();
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: { error: 'Too many login attempts' },
});

router.use(cookieParser());
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const site = req.get('Sec-Fetch-Site');
  if (site && !['same-origin', 'none'].includes(site)) {
    return res.status(403).json({ error: 'Cross-origin admin request denied' });
  }
  next();
});

router.post('/auth/login', loginLimit, async (req, res) => {
  const { email, password } = req.body ?? {};
  if (
    !validEmail(email) ||
    typeof password !== 'string' ||
    !password ||
    password.length > 128
  ) {
    return res.status(400).json({ error: 'Email and password required' });
  }
  const admin = await authenticate(email, password);
  if (!admin) return res.status(401).json({ error: 'Invalid credentials' });
  req.admin = admin;
  await startSession(req, res, admin);
  res.json({ admin });
});

// All admin routes below this point require a valid session.
router.use(requireAdmin);
router.use('/valuation/xindian', xindian);
router.use('/valuation', valuation);
router.get('/security', async (req, res) => res.json(await recent()));
router.get('/auth/me', (req, res) => res.json({ admin: req.admin }));
router.post('/auth/logout', endSession);
router.use((req, res, next) => {
  if (
    process.env.NODE_ENV === 'production' &&
    !process.env.ESTATE_DATA_DIR &&
    !process.env.DATABASE_URL
  ) {
    return res.status(503).json({ error: 'Agency storage is not configured' });
  }
  next();
});
router.use(office);
router.use('/stats', stats);
router.use('/properties', properties);
router.use('/finance', finance);
router.use('/insights', insights);

export default router;
