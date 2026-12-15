import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../backend/app.js';
import { openStore } from '../backend/db/store.js';

test('Доступ к стенду до входа, после ввода кода и после блокировки', async (t) => {
  const store = await openStore({ file: ':memory:', history: true });
  const app = createApp(store, undefined, 'code-for-tests-only');
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(async () => {
    server.close();
    await store.close();
  });
  const call = (path, data, cookie = '') =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: data ? 'POST' : 'GET',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(data),
    });
  assert.equal((await call('overview')).status, 423);
  assert.equal((await call('login', {})).status, 423);
  assert.equal((await call('health')).status, 200);
  assert.equal((await call('unlock', { code: 'wrong' })).status, 403);
  assert.equal((await call('slides')).status, 423);
  const unlock = await call('unlock', { code: 'code-for-tests-only' });
  const header = unlock.headers.get('set-cookie');
  assert.match(header, /HttpOnly.*Secure/);
  const cookie = header.split(';')[0];
  assert.equal((await call('overview', undefined, cookie)).status, 200);
  for (const name of ['slides', 'report']) {
    const pdf = await call(name, undefined, cookie);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.equal(pdf.headers.get('cache-control'), 'no-store');
    assert.equal(
      Buffer.from(await pdf.arrayBuffer())
        .subarray(0, 4)
        .toString(),
      '%PDF',
    );
  }
  assert.equal((await call('lock', {}, cookie)).status, 200);
  assert.equal((await call('session', undefined, cookie)).status, 423);
});
