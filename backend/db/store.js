import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { accounts, applyAction, visible, registration, profileName } from '../../shared/model.js';
import { overview } from '../../shared/overview.js';
import { seed, historySamples } from '../../shared/seed.js';

const schema = readFileSync(new URL('migrations/001_initial.sql', import.meta.url), 'utf8');
function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 32).toString('hex');
}

async function connection(options) {
  if (options.url || options.usePg) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({
      connectionString: options.url,
      max: 1,
      connectionTimeoutMillis: 15000,
    });
    pool.on('error', () => console.warn('Соединение с PostgreSQL закрыто.'));
    let client = pool;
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
      async acquire() {
        client = await pool.connect();
      },
      release(error) {
        const current = client;
        client = pool;
        current.release(error);
      },
      close: () => pool.end(),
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
      await db.acquire?.();
      try {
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
      } finally {
        db.release?.();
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
    for (const [i, f] of (r.feedback || []).entries()) {
      if (!previous?.feedback?.[i])
        await query(
          'INSERT INTO feedback (report_id,seq,actor,created,note,stars,cycle) VALUES (?,?,?,?,?,?,?)',
          [r.id, i + 1, f.actor, f.created, f.note, f.stars, f.cycle],
        );
      else if (previous.feedback[i].note !== f.note)
        await query('UPDATE feedback SET note=? WHERE report_id=? AND seq=?', [
          f.note,
          r.id,
          i + 1,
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
    const rows = await query(
      'SELECT r.*, d.deleted_at FROM reports r LEFT JOIN deleted_reports d ON d.report_id=r.id ORDER BY r.id DESC',
    );
    for (const row of rows) if (!row.deleted_at) delete row.deleted_at;
    const byId = new Map(rows.map((r) => [r.id, { ...r, participants: [], events: [] }]));
    for (const { report_id, ...p } of await query('SELECT * FROM participations ORDER BY joined')) {
      byId.get(report_id).participants.push(p);
    }
    for (const { report_id, seq, ...e } of await query(
      'SELECT * FROM events ORDER BY report_id,seq',
    )) {
      byId.get(report_id).events.push(e);
    }
    for (const { report_id, seq, ...f } of await query(
      'SELECT * FROM feedback ORDER BY report_id,seq',
    )) {
      const row = byId.get(report_id);
      (row.feedback ??= []).push(f);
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
      if (options.seed !== false)
        for (const r of options.history ? [...historySamples(), ...seed()] : seed()) await save(r);
    }, true);
  } catch (error) {
    await db.close();
    throw error;
  }
  return {
    dialect: db.dialect,
    ping: () => transaction(() => query('SELECT 1')),
    close: db.close,
    overview: () =>
      transaction(async () =>
        overview(
          await query(
            `SELECT r.id, r.category, r.status, r.created,
        (SELECT MAX(e.created) FROM events e WHERE e.report_id=r.id AND e.kind='done') AS completed
        FROM reports r WHERE NOT EXISTS (SELECT 1 FROM deleted_reports d WHERE d.report_id=r.id)`,
          ),
        ),
      ),
    trash: () =>
      transaction(() =>
        query(
          'SELECT r.id,r.title,r.address,d.deleted_at FROM reports r JOIN deleted_reports d ON d.report_id=r.id ORDER BY d.deleted_at DESC',
        ),
      ),
    users: () => transaction(() => query('SELECT login,name,role FROM users ORDER BY login')),
    register: (data) =>
      transaction(async () => {
        const u = registration(data);
        const result = await query(
          'INSERT INTO users (login,name,role,password_hash) VALUES (?,?,?,?) ON CONFLICT(login) DO NOTHING' +
            (db.dialect === 'postgres' ? ' RETURNING login' : ''),
          [u.login, u.name, u.role, hashPassword(data.password)],
        );
        if (
          (db.dialect === 'sqlite' && !result.changes) ||
          (db.dialect === 'postgres' && !result.length)
        )
          throw Object.assign(Error('Логин занят.'), { status: 409 });
        return u;
      }, true),
    rename: (user, name) =>
      transaction(async () => {
        name = profileName(name);
        await query('UPDATE users SET name=? WHERE login=?', [name, user.login]);
        return { ...user, name };
      }, true),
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
        if (action === 'delete') {
          await query(
            'INSERT INTO deleted_reports (report_id,deleted_at,deleted_by) VALUES (?,?,?)',
            [changed.id, changed.deleted_at, user.login],
          );
          return { id: changed.id };
        }
        if (action === 'restore') {
          await query('DELETE FROM deleted_reports WHERE report_id=?', [changed.id]);
          return changed;
        }
        await save(
          changed,
          rows.find((r) => r.id === changed.id),
        );
        return changed;
      }, true),
  };
}
