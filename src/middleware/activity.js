const pool = require('../config/db');

const ACTIONS = [
  ['POST', /^\/api\/admin\/logout$/, 'Admin logout'],
  ['POST', /^\/api\/admin\/accounts$/, 'Admin created'],
  ['DELETE', /^\/api\/admin\/accounts\/(\d+)$/, 'Admin removed'],
  ['POST', /^\/api\/admin\/login$/, 'Admin login'],
  ['POST', /^\/api\/properties$/, 'Property added'],
  ['PUT', /^\/api\/properties\/(\d+)$/, 'Property updated'],
  ['DELETE', /^\/api\/properties\/(\d+)$/, 'Property deleted'],
  ['PATCH', /^\/api\/inquiries\/(\d+)$/, 'Inquiry status changed'],
  ['POST', /^\/api\/admin\/expenses$/, 'Expense added'],
  ['POST', /^\/api\/admin\/expenses\/[\w-]+\/void$/, 'Expense removed'],
];

module.exports = function activity(req, res, next) {
  const path = req.originalUrl.split('?')[0].replace(/\/$/, '');
  const match = ACTIONS.find(([method, pattern]) => method === req.method && pattern.test(path));
  if (!match) return next();

  res.once('finish', () => {
    const target = match[1].exec(path)[1];
    const event = {
      action: target ? `${match[2]} #${target}` : match[2],
      status: res.statusCode,
      actor: req.admin?.email || null,
    };
    pool
      .query('INSERT INTO he_audit (event) VALUES ($1)', [event])
      .catch((err) => console.error('Could not save the activity:', err.message));
  });
  next();
};
