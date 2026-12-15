import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';

const digest = (value) => createHash('sha256').update(value).digest();
export function installGate(app, code, sessions) {
  if (!code) return;
  const passes = new Map();
  const maxAge = 2 * 3600000;
  const options = { sameSite: 'strict', secure: true, httpOnly: true, path: '/api' };
  app.use('/api', (req, res, next) => {
    const now = Date.now();
    for (const [id, until] of passes) if (now >= until) passes.delete(id);
    const pass = req.headers.cookie?.match(/(?:^|;\s*)pgo_pass=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (req.method === 'POST' && req.path === '/unlock') {
      if (
        typeof req.body?.code !== 'string' ||
        !timingSafeEqual(digest(req.body.code), digest(code))
      )
        return res.status(403).json({ error: 'Неверный код показа.' });
      const token = randomBytes(32).toString('hex');
      passes.delete(pass);
      passes.set(token, now + maxAge);
      return res.cookie('pgo_pass', token, { ...options, maxAge }).json({ ok: true });
    }
    if (!passes.has(pass)) return res.status(423).json({ error: 'Введите код показа.' });
    if (req.method === 'POST' && req.path === '/lock') {
      passes.delete(pass);
      sessions.delete(req.headers.cookie?.match(/(?:^|;\s*)pgo_sid=([a-f0-9]{64})/)?.[1]);
      return res.clearCookie('pgo_pass', options).clearCookie('pgo_sid').json({ ok: true });
    }
    next();
  });
}
