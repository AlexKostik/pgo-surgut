import { Indicators } from './Account.jsx';
import React from 'react';
import { late, categories, statuses } from '../../../shared/model.js';
export function Statistics({ rows, filter }) {
  const count = (key) => rows.filter((r) => (key === 'late' ? late(r) : r.status === key)).length;
  return (
    <section className="stats">
      <h1>Сводка по обращениям</h1>
      <div className="counts">
        {Object.entries({ ...statuses, late: 'Просрочено' }).map(([id, name]) => (
          <button className="card" onClick={() => filter(id, '')} key={id}>
            <span className="inline">
              <i className={id} />
              {name}
            </span>
            <b>{count(id)}</b>
          </button>
        ))}
      </div>
      <Indicators rows={rows} />
      <div className="card chart">
        <h2>Поступило за четыре месяца</h2>
        {[3, 2, 1, 0].map((offset) => {
          const date = new Date(Date.now() + 18000000);
          date.setUTCDate(1);
          date.setUTCMonth(date.getUTCMonth() - offset);
          const month = date.toISOString().slice(0, 7);
          const n = rows.filter((r) =>
            new Date(Date.parse(r.created) + 18000000).toISOString().startsWith(month),
          ).length;
          return (
            <div
              key={month}
              style={{
                display: 'grid',
                gridTemplateColumns: '100px 1fr 32px',
                alignItems: 'center',
                gap: 12,
                marginTop: 12,
              }}
            >
              <span>{date.toLocaleString('ru', { month: 'long', timeZone: 'UTC' })}</span>
              <span className="bar">
                <span style={{ width: (100 * n) / (rows.length || 1) + '%' }} />
              </span>
              <b>{n}</b>
            </div>
          );
        })}
      </div>
      <div className="card chart">
        <h2>По категориям</h2>
        <p>Всего работ · {rows.length}</p>
        {Object.entries(categories).map(([id, name]) => {
          const n = rows.filter((r) => r.category === id).length;
          return (
            <button key={id} onClick={() => filter('', id)}>
              <span>{name}</span>
              <span className="bar">
                <span style={{ width: (100 * n) / (rows.length || 1) + '%' }} />
              </span>
              <b>{n}</b>
            </button>
          );
        })}
      </div>
      <small>
        Нажмите на статус или категорию, чтобы увидеть обращения. Просроченные работы входят в свой
        текущий статус.
      </small>
    </section>
  );
}
