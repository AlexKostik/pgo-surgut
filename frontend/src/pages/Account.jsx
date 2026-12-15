import React, { useState, useEffect } from 'react';
import { mine, roles, labels, currentRatings } from '../../../shared/model.js';
import { api } from '../api.js';
import { ErrorBox } from '../components/UI.jsx';

export function notices(rows, user) {
  return rows
    .filter((r) => user.role !== 'resident' || mine(r, user))
    .flatMap((r) =>
      r.events
        .filter((e) => e.actor !== user.login && e.kind !== 'join')
        .map((e) => ({ ...e, id: r.id, title: r.title })),
    )
    .sort((a, b) => b.created.localeCompare(a.created));
}

export function Account({ user, rows, open, save, busy, error }) {
  const [name, setName] = useState(user.name);
  const [users, setUsers] = useState([]);
  const [failure, setFailure] = useState('');
  const admin = user.role === 'dispatcher';
  useEffect(() => {
    if (admin)
      api('/users')
        .then(setUsers)
        .catch((e) => setFailure(e.message));
  }, [admin, user]);
  const items = notices(rows, user);
  const reports = user.role === 'resident' ? rows.filter((r) => mine(r, user)) : rows;
  return (
    <section className="cabinet">
      <h1>Личный кабинет</h1>
      <div className="cabinet-grid">
        <div>
          <form
            className="card block"
            onSubmit={(e) => {
              e.preventDefault();
              save(name);
            }}
          >
            <h2>{roles[user.role]}</h2>
            <p>
              @{user.login} · Обращений {reports.length}
            </p>
            <label>
              Имя в профиле
              <input
                required
                minLength={2}
                maxLength={45}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy || name.trim() === user.name}>
              Сохранить имя
            </button>
            <ErrorBox text={error} />
          </form>
          {admin && (
            <section className="card block">
              <h2>Администрирование</h2>
              <p>Пользователи · {users.length}</p>
              <ErrorBox text={failure} />
              {users.map((u) => (
                <div className="line-item" key={u.login}>
                  <b>{u.name}</b>
                  <small>
                    @{u.login} · {roles[u.role]}
                  </small>
                </div>
              ))}
              <p>Для модерации откройте обсуждение в карточке обращения.</p>
            </section>
          )}
        </div>
        <div className="card block">
          <h2>Уведомления</h2>
          {!items.length && <p>Здесь появятся изменения статуса ваших обращений.</p>}
          {items.map((e) => (
            <button
              className="line-item"
              key={e.id + e.created + e.kind}
              onClick={() => open(e.id)}
            >
              <small>
                {new Date(e.created).toLocaleString('ru-RU', {
                  timeZone: 'Asia/Yekaterinburg',
                  day: 'numeric',
                  month: 'long',
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                · № {e.id}
              </small>
              <strong>
                {labels[e.kind]} · {e.title}
              </strong>
              <span>{e.note}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Feedback({ r, user, send, busy }) {
  const [note, setNote] = useState('');
  const allowed = mine(r, user) || user.role === 'dispatcher' || r.worker === user.login;
  const canRate =
    r.status === 'done' &&
    user.role === 'resident' &&
    mine(r, user) &&
    !currentRatings(r).some((f) => f.actor === user.login);
  return (
    <section className="discussion">
      {canRate && (
        <>
          <h2>Как выполнена работа?</h2>
          <div className="ratings">
            {[1, 2, 3, 4, 5].map((stars) => (
              <button key={stars} disabled={busy} onClick={() => send('rate', { id: r.id, stars })}>
                {stars} ★
              </button>
            ))}
          </div>
        </>
      )}
      <h2>Обсуждение</h2>
      {(r.feedback || []).map((f, index) => (
        <div className="line-item" key={index}>
          <small>
            @{f.actor} ·{' '}
            {new Date(f.created).toLocaleString('ru-RU', { timeZone: 'Asia/Yekaterinburg' })}
          </small>
          <span>{f.stars ? f.stars + ' из 5 · ' + f.note : f.note}</span>
          {!f.stars && user.role === 'dispatcher' && f.note !== 'Комментарий скрыт модератором' && (
            <button
              className="plain"
              disabled={busy}
              onClick={() => {
                if (confirm('Скрыть текст комментария для всех?'))
                  send('moderate', { id: r.id, index });
              }}
            >
              Скрыть комментарий
            </button>
          )}
        </div>
      ))}
      {allowed ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await send('comment', { id: r.id, note })) setNote('');
          }}
        >
          <label>
            Комментарий
            <textarea
              rows={2}
              required
              maxLength={500}
              placeholder="Уточните детали обращения"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <button disabled={busy || !note.trim()} className="primary">
            Отправить комментарий
          </button>
        </form>
      ) : (
        <p>В обсуждении участвуют автор, присоединившиеся жители и сотрудники.</p>
      )}
    </section>
  );
}

export function Indicators({ rows }) {
  const ratings = rows.flatMap(currentRatings);
  const done = rows.filter((r) => r.status === 'done');
  const hours = done.map(
    (r) =>
      (Date.parse(r.events.findLast((e) => e.kind === 'done').created) - Date.parse(r.created)) /
      3600000,
  );
  const avg = (list) =>
    list.length
      ? (list.reduce((a, b) => a + b, 0) / list.length).toLocaleString('ru-RU', {
          maximumFractionDigits: 1,
        })
      : 'Нет данных';
  const data = [
    [
      'Доля выполненных',
      rows.length ? Math.round((done.length * 100) / rows.length) + ' %' : 'Нет данных',
    ],
    ['Среднее время до выполнения, ч', avg(hours)],
    ['Присоединились', rows.reduce((n, r) => n + r.participants.length, 0)],
    ['Оценка из 5 · отзывов ' + ratings.length, avg(ratings.map((f) => f.stars))],
  ];
  return (
    <div className="metrics">
      {data.map(([label, value]) => (
        <div key={label} className="card">
          <small>{label}</small>
          <b>{value}</b>
        </div>
      ))}
    </div>
  );
}
