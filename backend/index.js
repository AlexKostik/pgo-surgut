import { createApp } from './app.js';
import { openStore } from './db/store.js';

if (
  process.env.RENDER &&
  (!process.env.DATABASE_URL || (process.env.PGO_ACCESS_CODE || '').length < 16)
)
  throw Error('Для стенда нужны DATABASE_URL и длинный PGO_ACCESS_CODE.');
const store = await openStore({
  url: process.env.DATABASE_URL,
  history: !!process.env.RENDER,
  usePg: Boolean(process.env.PGHOST),
  file: process.env.PGO_FILE,
  password: process.env.DEMO_PASSWORD,
});
const app = createApp(store);
const port = Number(process.env.PORT ?? 3100);
const server = app.listen(port, process.env.HOST ?? '127.0.0.1', () =>
  console.log('ПГО • http://127.0.0.1:' + port + ' • ' + store.dialect),
);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () =>
    server.close(async () => {
      await store.close();
    }),
  );
}
