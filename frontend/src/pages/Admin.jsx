import React, { useEffect, useState } from 'react';
import { roles, late } from '../../../shared/model.js';
import { api } from '../api.js';
import { ErrorBox } from '../components/UI.jsx';

export function Admin({ rows, open, busy, error, send }) {
  const [users, setUsers] = useState(null);
  const [trash, setTrash] = useState(null);
  const [trashError, setTrashError] = useState('');
  useEffect(() => {
    let active = true;
    api('/trash')
      .then((items) => {
        if (active) {
          setTrash(items);
          setTrashError('');
        }
      })
      .catch((err) => {
        if (active) setTrashError(err.message);
      });
    return () => {
      active = false;
    };
  }, [rows]);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [failure, setFailure] = useState('');
  useEffect(() => {
    api('/users')
      .then(setUsers)
      .catch((e) => setFailure(e.message));
  }, []);
  const filtered = (users || []).filter(
    (u) =>
      (!role || u.role === role) &&
      (u.name + ' @' + u.login).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const comments = rows
    .flatMap((r) =>
      (r.feedback || []).map((f, index) => ({ ...f, index, id: r.id, title: r.title })),
    )
    .filter((f) => !f.stars && f.note !== 'Комментарий скрыт модератором')
    .sort((a, b) => b.created.localeCompare(a.created));
  const overdue = rows.filter((r) => late(r));
  return (
    <section className="cabinet administration">
      <div className="cabinet-head">
        <div>
          <small>Управление порталом</small>
          <h1>Панель администратора</h1>
        </div>
        <div className="profile-count">
          <b>{users?.length ?? '…'}</b>Пользователей
        </div>
        <div className="profile-count">
          <b>{comments.length}</b>Комментариев
        </div>
        <div className="profile-count">
          <b>{overdue.length}</b>Просрочено
        </div>
      </div>
      <ErrorBox text={error} />
      <details className="card block trash">
        <summary>Корзина · {trash?.length ?? '…'}</summary>
        <ErrorBox text={trashError} />
        {trash?.length === 0 && <p>Удалённых обращений нет.</p>}
        {trash?.map((r) => (
          <article className="line-item" key={r.id}>
            <b>
              № {r.id} · {r.title}
            </b>
            <small>
              {r.address} · Удалено{' '}
              {new Date(r.deleted_at).toLocaleString('ru-RU', { timeZone: 'Asia/Yekaterinburg' })}
            </small>
            <button className="link" disabled={busy} onClick={() => send('restore', { id: r.id })}>
              Восстановить
            </button>
          </article>
        ))}
      </details>
      <div className="cabinet-grid">
        <section className="card block">
          <h2>Пользователи · {filtered.length}</h2>
          <input
            type="search"
            aria-label="Поиск пользователей"
            placeholder="Имя или логин"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select aria-label="Роль" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Все роли</option>
            {Object.entries(roles).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <ErrorBox text={failure} />
          {!users && !failure && <p role="status">Загружаем пользователей…</p>}
          {users && !filtered.length && !failure && <p>Пользователи не найдены</p>}
          {filtered.map((u) => (
            <div className="line-item person" key={u.login}>
              <span className="monogram">{u.name[0]}</span>
              <b>{u.name}</b>
              <small>
                @{u.login} · {roles[u.role]}
              </small>
            </div>
          ))}
        </section>
        <div>
          <section className="card block">
            <h2>Модерация комментариев · {comments.length}</h2>
            {!comments.length && <p>Нет открытых комментариев.</p>}
            {comments.map((f) => (
              <article className="line-item" key={f.id + '-' + f.index}>
                <button className="link" onClick={() => open(f.id)}>
                  № {f.id} · {f.title}
                </button>
                <small>
                  @{f.actor} ·{' '}
                  {new Date(f.created).toLocaleString('ru-RU', { timeZone: 'Asia/Yekaterinburg' })}
                </small>
                <p>{f.note}</p>
                <button
                  className="plain"
                  disabled={busy}
                  onClick={() => {
                    if (confirm('Скрыть текст для всех? Восстановить его будет нельзя.'))
                      send('moderate', { id: f.id, index: f.index });
                  }}
                >
                  Скрыть комментарий
                </button>
              </article>
            ))}
          </section>
          <section className="card block">
            <h2>Просроченные работы · {overdue.length}</h2>
            {!overdue.length && <p>Все работы укладываются в срок.</p>}
            {overdue.map((r) => (
              <button key={r.id} className="line-item" onClick={() => open(r.id)}>
                <b>
                  № {r.id} · {r.title}
                </b>
                <small>
                  {r.address} · до {r.due.split('-').reverse().join('.')}
                </small>
              </button>
            ))}
          </section>
        </div>
      </div>
    </section>
  );
}
