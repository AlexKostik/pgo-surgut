import { createApp } from './app.js';
import { openStore } from './db/store.js';

const store = await openStore({
  url: process.env.DATABASE_URL,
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
