import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { accounts, applyAction, visible } from '../../shared/model.js';
import { seed } from '../../shared/seed.js';

const schema = readFileSync(new URL('migrations/001_initial.sql', import.meta.url), 'utf8');
function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 32).toString('hex');
}

async function connection(options) {
  if (options.url || options.usePg) {
    const { default: pg } = await import('pg');
    const client = new pg.Client(options.url ? { connectionString: options.url } : {});
    await client.connect();
    return {
      dialect: 'postgres',
      async query(sql, params = []) {
        let n = 0;
        const result = await client.query(
          sql.replace(/\?/g, () => '$' + ++n),
          params,
        );
        return result.rows;
      },
      exec: (sql) => client.query(sql),
      close: () => client.end(),
    };
  }
  const { DatabaseSync } = await import('node:sqlite');
  const file = options.file || 'data/pgo.sqlite';
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const sql = new DatabaseSync(file);
  sql.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  return {
    dialect: 'sqlite',
    query(statement, params = []) {
      const prepared = sql.prepare(statement);
      if (/^SELECT/i.test(statement)) return prepared.all(...params);
      return prepared.run(...params);
    },
    exec: (statement) => sql.exec(statement),
    close: () => sql.close(),
  };
}

export async function openStore(options = {}) {
  const db = await connection(options);
  const { query, exec } = db;
  // Один клиент на учебный сервер. Запросы не должны попадать в чужую транзакцию.
  let tail = Promise.resolve();
  function transaction(work, write = false) {
    const job = tail.then(async () => {
      await exec(
        db.dialect === 'postgres'
          ? write
            ? 'BEGIN'
            : 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'
          : write
            ? 'BEGIN IMMEDIATE'
            : 'BEGIN',
      );
      try {
        if (write && db.dialect === 'postgres') {
          await exec('LOCK TABLE reports IN SHARE ROW EXCLUSIVE MODE');
        }
        const value = await work();
        await exec('COMMIT');
        return value;
      } catch (error) {
        await exec('ROLLBACK');
        throw error;
      }
    });
    tail = job.catch(() => {});
    return job;
  }

  async function save(r, previous) {
    if (!previous) {
      await query(
        'INSERT INTO reports (id,author,title,address,description,category,lat,lng,created,status,worker,due) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        [
          r.id,
          r.author,
          r.title,
          r.address,
          r.description,
          r.category,
          r.lat,
          r.lng,
          r.created,
          r.status,
          r.worker,
          r.due,
        ],
      );
    } else {
      await query('UPDATE reports SET status=?,worker=?,due=? WHERE id=?', [
        r.status,
        r.worker,
        r.due,
        r.id,
      ]);
    }
    for (const p of r.participants.slice(previous?.participants.length ?? 0)) {
      await query('INSERT INTO participations (report_id,resident,joined) VALUES (?,?,?)', [
        r.id,
        p.resident,
        p.joined,
      ]);
    }
    for (let i = previous?.events.length ?? 0; i < r.events.length; i++) {
      const e = r.events[i];
      await query(
        'INSERT INTO events (report_id,seq,actor,kind,note,photo,created) VALUES (?,?,?,?,?,?,?)',
        [r.id, i + 1, e.actor, e.kind, e.note, e.photo, e.created],
      );
    }
  }

  async function list() {
    const rows = await query('SELECT * FROM reports ORDER BY id DESC');
    const byId = new Map(rows.map((r) => [r.id, { ...r, participants: [], events: [] }]));
    for (const { report_id, ...p } of await query('SELECT * FROM participations ORDER BY joined')) {
      byId.get(report_id).participants.push(p);
    }
    for (const { report_id, seq, ...e } of await query(
      'SELECT * FROM events ORDER BY report_id,seq',
    )) {
      byId.get(report_id).events.push(e);
    }
    return [...byId.values()];
  }

  try {
    await exec(schema);
    await transaction(async () => {
      if ((await query('SELECT login FROM users LIMIT 1')).length) return;
      for (const u of accounts) {
        await query('INSERT INTO users (login,name,role,password_hash) VALUES (?,?,?,?)', [
          u.login,
          u.name,
          u.role,
          hashPassword(options.password || 'surgut-demo'),
        ]);
      }
      if (options.seed !== false) for (const r of seed()) await save(r);
    }, true);
  } catch (error) {
    await db.close();
    throw error;
  }
  return {
    dialect: db.dialect,
    close: db.close,
    authenticate(login, password) {
      return transaction(async () => {
        const [row] = await query('SELECT * FROM users WHERE login=?', [login]);
        if (!row) return null;
        const [salt, digest] = row.password_hash.split(':');
        if (!timingSafeEqual(scryptSync(password, salt, 32), Buffer.from(digest, 'hex')))
          return null;
        return { login: row.login, role: row.role, name: row.name };
      });
    },
    reports: (user) => transaction(async () => visible(await list(), user)),
    apply: (user, action, body) =>
      transaction(async () => {
        const rows = await list();
        const changed = applyAction(rows, user, action, body);
        await save(
          changed,
          rows.find((r) => r.id === changed.id),
        );
        return changed;
      }, true),
  };
}
