import { installGate } from './gate.js';
import { addressLookup } from './address.js';
import express from 'express';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { check } from '../shared/model.js';

const ttl = 8 * 3600;
const cookie = 'pgo_sid';
export function createApp(
  store,
  lookup = addressLookup(process.env.REVERSE_URL),
  code = process.env.PGO_ACCESS_CODE,
) {
  const app = express();
  const sessions = new Map();
  app.disable('x-powered-by');
  app.use(
    '/api',
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      if (req.method === 'POST' && !req.is('application/json')) {
        return res.status(415).json({ error: 'Ожидается JSON.' });
      }
      next();
    },
    express.json({ limit: '2300kb' }),
  );
  app.get('/healthz', (_, res) => res.send('ok'));
  app.get('/api/health', async (_, res) => {
    await store.ping();
    res.json({
      ok: true,
      database: store.dialect,
      protected: !!code,
      version: process.env.RENDER_GIT_COMMIT?.slice(0, 7) || '5.1',
    });
  });
  installGate(app, code, sessions);
  if (code) {
    for (const [route, file] of [
      ['slides', 'Presentation'],
      ['report', 'PGO_Kostin_607-52'],
    ]) {
      app.get('/api/' + route, (_, res) =>
        res.sendFile(file + '.pdf', { root: 'docs', cacheControl: false }),
      );
    }
  }
  app.get('/api/overview', async (_, res) => res.json(await store.overview()));

  app.use('/api', (req, res, next) => {
    const now = Date.now();
    for (const [key, session] of sessions) if (session.until <= now) sessions.delete(key);
    req.sid = req.headers.cookie?.match(/(?:^|;\s*)pgo_sid=([a-f0-9]{64})(?:;|$)/)?.[1];
    req.user = sessions.get(req.sid)?.user;
    next();
  });
  app.post(['/api/login', '/api/register'], async (req, res) => {
    const { login, password } = req.body ?? {};
    check(
      typeof login === 'string' && typeof password === 'string' && password.length <= 128,
      'Введите логин и пароль.',
    );
    const user =
      req.path === '/api/register'
        ? await store.register(req.body)
        : await store.authenticate(login.trim().toLowerCase(), password);
    check(user, 'Логин или пароль не подошёл.', 401);
    sessions.delete(req.sid);
    const sid = randomBytes(32).toString('hex');
    sessions.set(sid, { user, until: Date.now() + ttl * 1000 });
    res
      .cookie(cookie, sid, {
        secure: !!code,
        maxAge: ttl * 1000,
        sameSite: 'strict',
        httpOnly: true,
      })
      .json({ user });
  });
  app.post('/api/logout', (req, res) => {
    sessions.delete(req.sid);
    res.clearCookie(cookie).json({ ok: true });
  });
  app.get('/api/session', (req, res) => res.json({ user: req.user || null }));
  app.use('/api', (req, res, next) => {
    check(req.user, 'Войдите в систему.', 401);
    next();
  });
  app.post('/api/profile', async (req, res) => {
    const user = await store.rename(req.user, req.body?.name);
    for (const s of sessions.values()) if (s.user.login === user.login) s.user = user;
    res.json({ user });
  });
  app.get('/api/trash', async (req, res) => {
    check(req.user.role === 'dispatcher', 'Недостаточно прав.', 403);
    res.json(await store.trash());
  });
  app.get('/api/users', async (req, res) => {
    check(req.user.role === 'dispatcher', 'Недостаточно прав.', 403);
    res.json(await store.users());
  });
  app.post('/api/address', async (req, res) => {
    check(req.user.role === 'resident', 'Недостаточно прав.', 403);
    res.json({ address: await lookup(req.body ?? {}) });
  });
  app.get('/api/config', (_, res) => res.json({ yandexKey: process.env.YANDEX_MAPS_KEY || '' }));
  app.get('/api/reports', async (req, res) => res.json(await store.reports(req.user)));
  app.post('/api/reports', async (req, res) => {
    res.status(201).json(await store.apply(req.user, 'create', req.body));
  });
  app.post('/api/reports/:id/:action', async (req, res) => {
    const { id, action } = req.params;
    check(/^\d+$/.test(id) && action !== 'create', 'Неверный путь.', 404);
    res.json(await store.apply(req.user, action, { ...req.body, id: Number(id) }));
  });
  app.use('/api', (_, res) => res.status(404).json({ error: 'Маршрут не найден.' }));
  const index = 'frontend/dist/index.html';
  const page = existsSync(index) && readFileSync(index, 'utf8');
  function errorPage(res, code) {
    res
      .status(code)
      .type('html')
      .send(
        page
          .replace('<html ', '<html data-error="' + code + '" ')
          .replace('<head>', '<head><base href="/">'),
      );
  }
  if (page) {
    app.use(express.static('frontend/dist'));
    app.use((req, res) => errorPage(res, 404));
  } else
    app.get('/', (_, res) =>
      res
        .status(503)
        .send('Для запуска интерфейса выполните npm run setup и перезапустите сервер.'),
    );
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    if (page && status >= 500 && !req.path.startsWith('/api/')) return errorPage(res, 500);
    const message =
      status === 413
        ? 'Фотография слишком большая.'
        : err.type === 'entity.parse.failed'
          ? 'Проверьте формат JSON.'
          : status >= 500
            ? 'Не удалось сохранить данные. Повторите попытку.'
            : err.message;
    res.status(status).json({ error: message });
  });
  return app;
}
