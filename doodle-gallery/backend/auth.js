import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// In production, set JWT_SECRET as a real environment variable.
// This fallback is fine for local dev only.
const JWT_SECRET = process.env.JWT_SECRET || 'doodle-gallery-dev-secret-change-me';
const TOKEN_TTL = '7d';

export function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password, hash) {
  return bcrypt.compareSync(password, hash);
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, username: user.username }, JWT_SECRET, { expiresIn: TOKEN_TTL });
}

// Express middleware: requires a valid "Authorization: Bearer <token>" header.
// On success attaches { id, username } to req.user.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header.' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { id: payload.sub, username: payload.username };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

// Like requireAuth, but doesn't fail if there's no token — just leaves
// req.user undefined. Useful for routes that behave differently for
// logged-in vs anonymous visitors (e.g. a public gallery).
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme === 'Bearer' && token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.user = { id: payload.sub, username: payload.username };
    } catch (err) {
      // ignore invalid token, treat as anonymous
    }
  }
  next();
}
