const jwt = require('jsonwebtoken');
const pool = require('../config/db');
module.exports = async function verifyAdmin(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  const deny = () => res.status(401).json({ success: false, message: 'Sign in to continue' });
  if (scheme !== 'Bearer' || !token) return deny();
  let session;
  try {
    session = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return deny();
  }
  if (!session.jti) return deny();
  const result = await pool.query(
    'SELECT 1 FROM admin_sessions WHERE id=$1 AND admin_id=$2 AND expires_at>now()',
    [session.jti, session.id],
  );
  if (!result.rowCount) return deny();
  req.admin = session;
  res.set('Cache-Control', 'no-store');
  next();
};
