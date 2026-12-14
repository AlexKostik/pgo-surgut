import React, { useState } from 'react';
import { categories, statuses, late, mine } from '../../../shared/model.js';
import { Icon, ErrorBox } from '../components/UI.jsx';
import { Ticket } from '../components/Ticket.jsx';
import { CityMap } from '../map/CityMap.jsx';

const empty = { query: '', status: '', category: '' };
export function Dashboard({
  rows,
  page,
  user,
  allTitle,
  filters,
  setFilters,
  busy,
  error,
  refresh,
  open,
  navigate,
}) {
  const [mobileMap, setMobileMap] = useState(false);
  const resident = user.role === 'resident';
  const filtered = rows.filter(
    (r) =>
      (page !== 'mine' || mine(r, user)) &&
      (!filters.status || (filters.status === 'late' ? late(r) : r.status === filters.status)) &&
      (!filters.category || filters.category === r.category) &&
      [r.title, r.address, r.id, r.description]
        .join(' ')
        .toLowerCase()
        .includes(filters.query.trim().toLowerCase().replace(/^№\s*/, '')),
  );
  return (
    <>
      <div className="toolbar row">
        <h1>
          {page === 'mine' ? 'Мои обращения' : allTitle} <span>{filtered.length}</span>
        </h1>
        <div className="inline">
          <button
            className="square"
            title="Обновить"
            aria-label="Обновить"
            disabled={busy}
            onClick={refresh}
          >
            <Icon name="RefreshCw" />
          </button>
          {resident && (
            <button className="primary" onClick={() => navigate('new')}>
              <Icon name="Plus" />
              Подать обращение
            </button>
          )}
        </div>
      </div>
      <ErrorBox text={error} />
      <div className="mobile-tabs">
        <button className={!mobileMap ? 'chosen' : ''} onClick={() => setMobileMap(false)}>
          Список
        </button>
        <button className={mobileMap ? 'chosen' : ''} onClick={() => setMobileMap(true)}>
          Карта
        </button>
      </div>
      <div className={'layout dashboard ' + (mobileMap ? 'mobile-map' : '')}>
        <div className="card panel">
          <div className="filters">
            <label className="search">
              <Icon name="Search" />
              <input
                type="search"
                aria-label="Поиск"
                placeholder="Адрес, название или номер"
                value={filters.query}
                onChange={(e) => setFilters({ ...filters, query: e.target.value })}
              />
            </label>
            <select
              aria-label="Категория"
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            >
              <option value="">Все категории</option>
              {Object.entries(categories).map(([id, c]) => (
                <option key={id} value={id}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Статус"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="">Все статусы</option>
              {Object.entries({ ...statuses, late: 'Просрочено' }).map(([id, s]) => (
                <option key={id} value={id}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="ticket-list">
            {filtered.length ? (
              filtered.map((r) => <Ticket key={r.id} r={r} open={open} />)
            ) : (
              <div className="empty">
                <Icon name="Search" size={32} />
                <h3>Обращений нет</h3>
                {Object.values(filters).some(Boolean) && (
                  <button className="link" onClick={() => setFilters(empty)}>
                    Сбросить фильтры
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        <CityMap rows={filtered} open={open} />
      </div>
    </>
  );
}
