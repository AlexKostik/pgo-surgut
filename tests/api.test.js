import test from 'node:test';
import assert from 'node:assert/strict';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../backend/app.js';
import { openStore } from '../backend/db/store.js';
import { day, matches, mine, late } from '../shared/model.js';

const sample = {
  title: 'Переход завален снегом',
  category: 'snow',
  address: 'пр. Ленина, 45',
  description: 'На подходе к переходу высокий сугроб.',
  lat: 61.2508,
  lng: 73.3947,
};
const photo =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const due = day(Date.now() + 86400000);
const assignment = { worker: 'roads', due };

// Передаём настоящие объекты HTTP в Express без привязки к TCP-порту.
function request(app, url, body, cookie = '') {
  return new Promise((resolve, reject) => {
    const req = new IncomingMessage(new Socket());
    req.method = body === undefined ? 'GET' : 'POST';
    req.url = '/api' + url;
    const json = body === undefined ? '' : JSON.stringify(body);
    req.headers = {
      host: 'localhost',
      cookie,
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(json)),
    };
    const res = new ServerResponse(req);
    res.end = (chunk) => {
      try {
        resolve({
          status: res.statusCode,
          data: JSON.parse(String(chunk)),
          cookie: res.getHeader('set-cookie')?.toString().split(';')[0],
        });
      } catch (e) {
        reject(e);
      }
    };
    req.push(Buffer.from(json));
    req.push(null);
    app(req, res);
  });
}
async function signIn(app, login) {
  const result = await request(app, '/login', { login, password: 'surgut-demo' });
  assert.equal(result.status, 200);
  assert.match(result.cookie, /^pgo_sid=/);
  return (url, body) => request(app, url, body, result.cookie);
}
async function setup(t, options = {}) {
  const store = await openStore({ file: ':memory:', seed: false, ...options });
  t.after(() => store.close());
  const app = createApp(store);
  const clients = await Promise.all(
    ['anna', 'misha', 'dispatch', 'roads', 'service'].map((id) => signIn(app, id)),
  );
  const [anna, misha, dispatch, roads, service] = clients;
  const result = await anna('/reports', sample);
  assert.equal(result.status, 201);
  return {
    app,
    anna,
    misha,
    dispatch,
    roads,
    service,
    report: result.data,
    path: '/reports/' + result.data.id + '/',
  };
}

test('Вход обязателен, неверный пароль и повторное использование сессии после выхода запрещены', async (t) => {
  const { app, anna } = await setup(t);
  assert.equal((await request(app, '/config')).status, 401);
  const settings = await anna('/config');
  assert.equal(settings.status, 200);
  assert.deepEqual(settings.data, { yandexKey: process.env.YANDEX_MAPS_KEY || '' });
  assert.equal((await anna('/unknown')).status, 404);
  assert.equal((await request(app, '/reports')).status, 401);
  assert.equal((await request(app, '/login', { login: 'anna', password: 'wrong' })).status, 401);
  await anna('/logout', {});
  assert.equal((await anna('/reports')).status, 401);
});
test('Житель не может назначить сотрудника или изменить служебный статус через тело запроса', async (t) => {
  const { anna, path } = await setup(t);
  for (const action of ['assign', 'start', 'finish', 'reopen']) {
    assert.equal(
      (await anna(path + action, { ...assignment, role: 'dispatcher', status: 'done' })).status,
      403,
    );
  }
  assert.equal((await anna('/reports')).data[0].status, 'new');
});
test('Сервер отклоняет неверный ввод без создания строки', async (t) => {
  const { anna, dispatch, path } = await setup(t);
  for (const invalid of [
    { lat: null },
    { lng: 20 },
    { title: ' ' },
    { description: 4 },
    { category: 'toString' },
    { photo: 'data:text/html;base64,QQ==' },
  ]) {
    assert.equal((await anna('/reports', { ...sample, ...invalid })).status, 400);
  }
  assert.equal((await dispatch(path + 'assign', { ...assignment, due: '2026-02-31' })).status, 400);
  assert.equal((await dispatch(path + 'assign', { ...assignment, worker: 'anna' })).status, 400);
  assert.equal((await anna('/reports')).data.length, 1);
});
test('Подсказка учитывает 150 метров, статус и категорию', () => {
  const near = { ...sample, lat: sample.lat + 0.001, status: 'new' };
  assert.deepEqual(
    matches(
      [
        near,
        { ...near, lat: sample.lat + 0.002 },
        { ...near, status: 'done' },
        { ...near, category: 'light' },
      ],
      sample,
    ),
    [near],
  );
});
test('При двух одновременных присоединениях остаётся одна связь и одна работа', async (t) => {
  const { anna, misha, path } = await setup(t);
  assert.equal((await anna(path + 'join', {})).status, 409);
  const results = await Promise.all([misha(path + 'join', {}), misha(path + 'join', {})]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const { data } = await misha('/reports');
  assert.equal(data.length, 1);
  assert.deepEqual(
    data[0].participants.map((p) => p.resident),
    ['misha'],
  );
  assert.ok(mine(data[0], { login: 'misha' }));
});
test('Чужому исполнителю не видна задача, переходы через этап и отчёт без фото запрещены', async (t) => {
  const { dispatch, roads, service, path } = await setup(t);
  assert.equal((await dispatch(path + 'assign', assignment)).status, 200);
  assert.deepEqual((await service('/reports')).data, []);
  assert.equal((await service(path + 'start', {})).status, 403);
  assert.equal((await roads(path + 'finish', { note: 'Завершено', photo })).status, 409);
  assert.equal((await roads(path + 'start', {})).status, 200);
  assert.equal((await roads(path + 'start', {})).status, 409);
  assert.equal((await roads(path + 'finish', { note: 'Завершено' })).status, 400);
  assert.equal((await roads(path + 'finish', { photo })).status, 400);
  assert.equal((await roads('/reports')).data[0].events.length, 3);
});

async function fullFlow(options) {
  let db = await openStore(options);
  let id;
  try {
    const app = createApp(db);
    const [anna, misha, dispatch, roads] = await Promise.all(
      ['anna', 'misha', 'dispatch', 'roads'].map((id) => signIn(app, id)),
    );
    id = (await anna('/reports', { ...sample, photo })).data.id;
    const path = '/reports/' + id + '/';
    assert.equal((await misha(path + 'join', {})).status, 200);
    assert.equal((await dispatch(path + 'assign', assignment)).status, 200);
    assert.equal((await roads(path + 'start', {})).status, 200);
    assert.equal((await roads(path + 'finish', { note: 'Снег убран', photo })).status, 200);
    assert.equal((await misha(path + 'join', {})).status, 409);
    for (const client of [anna, roads]) {
      assert.equal((await client(path + 'delete', { role: 'dispatcher' })).status, 403);
      assert.equal((await client('/trash')).status, 403);
    }
    assert.equal((await dispatch(path + 'delete', {})).status, 200);
    for (const client of [anna, misha, roads, dispatch])
      assert.deepEqual((await client('/reports')).data, []);
    assert.equal((await anna('/overview')).data.total, 0);
    assert.equal((await anna(path + 'comment', { note: 'Не видно' })).status, 404);
    assert.equal((await anna(path + 'restore', {})).status, 403);
    assert.equal((await dispatch(path + 'delete', {})).status, 404);
  } finally {
    await db.close();
  }
  db = await openStore(options);
  try {
    const app = createApp(db);
    const admin = await signIn(app, 'dispatch');
    assert.equal((await admin('/trash')).data[0].id, id);
    const resident = await signIn(app, 'anna');
    const next = await resident('/reports', sample);
    assert.ok(next.data.id > id);
    assert.equal((await admin('/reports/' + id + '/restore', {})).status, 200);
    assert.equal((await admin('/reports/' + id + '/restore', {})).status, 409);
    assert.deepEqual((await admin('/trash')).data, []);
    assert.equal((await resident('/overview')).data.completed, 1);
    for (const login of ['anna', 'misha']) {
      const client = await signIn(app, login);
      const r = (await client('/reports')).data.find((x) => x.id === id);
      assert.ok(mine(r, { login }));
      assert.equal(r.status, 'done');
      assert.deepEqual(
        r.events.map((e) => e.kind),
        ['new', 'join', 'assigned', 'working', 'done'],
      );
      assert.equal(r.events.at(-1).photo, photo);
      assert.equal(r.events.at(-1).note, 'Снег убран');
    }
    const dispatch = await signIn(app, 'dispatch');
    const url = '/reports/' + id + '/reopen';
    assert.equal((await dispatch(url, { due })).status, 400);
    const { data } = await dispatch(url, { note: 'Остался лёд', due });
    assert.equal(data.status, 'working');
    assert.equal(data.events.at(-2).photo, photo);
  } finally {
    await db.close();
  }
}
test('Два жителя видят одну историю и результат после перезапуска SQLite, возврат сохраняет фото', async (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'pgo-db-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  await fullFlow({ file: join(tmp, 'data.sqlite'), seed: false });
});
test('Срок сравнивается по местной дате и не меняет статус', () => {
  assert.equal(day(Date.parse('2026-12-13T19:00Z')), '2026-12-14');
  assert.equal(late({ status: 'done', due: '2020-01-01' }), false);
  assert.equal(late({ status: 'working', due: day() }), false);
  assert.equal(late({ status: 'working', due: '2020-01-01' }), true);
});
if (process.env.TEST_DATABASE_URL) {
  test('PostgreSQL: полный путь, переподключение к БД и возврат', () =>
    fullFlow({ url: process.env.TEST_DATABASE_URL, seed: false }));
}

test('Регистрация, профиль, обсуждение, модерация и повторная оценка', async (t) => {
  const { app, anna, dispatch, roads, misha, path } = await setup(t);
  const data = { login: 'Test3', name: 'Иван', role: 'dispatcher', password: 'test-demo-1' };
  const reg = await request(app, '/register', data);
  assert.equal(reg.data.user.role, 'resident');
  assert.equal((await request(app, '/register', data)).status, 409);
  assert.equal(
    (await request(app, '/profile', { name: 'Иванов', role: 'worker' }, reg.cookie)).data.user.name,
    'Иванов',
  );
  assert.equal((await request(app, '/login', data)).data.user.name, 'Иванов');
  assert.equal((await anna('/users')).status, 403);
  assert.ok((await dispatch('/users')).data.some((u) => u.login === 'test3' && !u.password_hash));
  assert.equal((await misha(path + 'comment', { note: 'Да' })).status, 403);
  assert.equal((await anna(path + 'comment', { note: 'Проблема на углу' })).status, 200);
  assert.equal((await anna(path + 'moderate', { index: 0 })).status, 403);
  assert.equal((await dispatch(path + 'moderate', { index: 0 })).status, 200);
  assert.equal((await anna('/reports')).data[0].feedback[0].note, 'Комментарий скрыт модератором');
  assert.equal((await anna(path + 'rate', { stars: 5 })).status, 409);
  await dispatch(path + 'assign', assignment);
  await roads(path + 'start', {});
  await roads(path + 'finish', { note: 'Всё готово', photo });
  assert.equal((await anna(path + 'rate', { stars: 6 })).status, 400);
  assert.equal((await anna(path + 'rate', { stars: 5 })).status, 200);
  assert.equal((await anna(path + 'rate', { stars: 4 })).status, 409);
  assert.equal((await anna('/reports')).data[0].feedback[1].stars, 5);
});

test('Адрес доступен жителю, проверяются границы, кэш и частота запросов', async (t) => {
  const { addressLookup } = await import('../backend/address.js');
  const store = await openStore({ file: ':memory:' });
  t.after(() => store.close());
  let calls = 0;
  const lookup = addressLookup('https://example.org/reverse', async (url) => {
    calls++;
    assert.equal(url.searchParams.get('lon'), '73.39470');
    return Response.json({ address: { road: 'проспект Ленина', house_number: '45' } });
  });
  const app = createApp(store, lookup);
  const anna = await signIn(app, 'anna');
  const roads = await signIn(app, 'roads');
  assert.equal((await request(app, '/address', sample)).status, 401);
  assert.equal((await roads('/address', sample)).status, 403);
  assert.equal((await anna('/address', { ...sample, lat: 0 })).status, 400);
  for (let i = 0; i < 2; i++)
    assert.equal((await anna('/address', sample)).data.address, 'проспект Ленина, 45');
  assert.equal((await anna('/address', { ...sample, lat: 61.25 })).data.address, null);
  assert.equal(calls, 1);
  assert.equal(await addressLookup('')(sample), null);
});

test('Публичная сводка обновляется без раскрытия текста, профилей и фото', async (t) => {
  const { app, dispatch, roads, path, report } = await setup(t);
  const read = async () => (await request(app, '/overview')).data;
  const first = await read();
  assert.equal(first.total, 1);
  assert.deepEqual(first.latest, [
    { id: report.id, category: 'snow', status: 'new', date: report.created },
  ]);
  assert.deepEqual(first.resolved, []);
  await dispatch(path + 'assign', assignment);
  await roads(path + 'start', {});
  assert.equal((await read()).working, 1);
  await roads(path + 'finish', { note: 'Проход свободен.', photo });
  const result = await read();
  assert.equal(result.completed, 1);
  assert.equal(result.working, 0);
  assert.deepEqual(Object.keys(result.resolved[0]).sort(), ['category', 'date', 'id', 'status']);
  assert.equal(result.resolved[0].id, report.id);
  await dispatch(path + 'reopen', { note: 'Повторить уборку.', due });
  assert.deepEqual((await read()).resolved, []);
});
