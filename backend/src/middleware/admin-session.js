import { SignJWT, jwtVerify } from 'jose';
const key = randomBytes(32);
import { randomBytes } from 'node:crypto';

const sessions = new Map();
const lifetime = 60 * 60 * 1000;
const secure = process.env.NODE_ENV === 'production';
const name = secure ? '__Host-he_admin' : 'he_admin';
const options = { httpOnly: true, sameSite: 'strict', secure, path: '/' };

export async function startSession(req, res, admin) {
  sessions.delete(req.cookies[name]);
  for (const [id, session] of sessions) {
    if (session.expires <= Date.now()) sessions.delete(id);
  }
  if (sessions.size >= 500) sessions.delete(sessions.keys().next().value);
  const id = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('HorizonEstate')
    .setAudience('admin')
    .setJti(randomBytes(32).toString('hex'))
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(key);
  sessions.set(id, { admin, expires: Date.now() + lifetime });
  res.cookie(name, id, { ...options, maxAge: lifetime });
}

export async function requireAdmin(req, res, next) {
  const id = req.cookies[name];
  try {
    await jwtVerify(id, key, {
      algorithms: ['HS256'],
      issuer: 'HorizonEstate',
      audience: 'admin',
    });
  } catch {
    return res.status(401).json({ error: 'Admin login required' });
  }
  const session = sessions.get(id);
  if (!session || session.expires <= Date.now()) {
    sessions.delete(id);
    return res.status(401).json({ error: 'Admin login required' });
  }
  req.admin = session.admin;
  next();
}

export function endSession(req, res) {
  sessions.delete(req.cookies[name]);
  res.clearCookie(name, options);
  res.sendStatus(204);
}
