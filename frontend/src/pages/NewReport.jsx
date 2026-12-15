import { api, standalone } from '../api.js';
import React, { useState } from 'react';
import { bounds, categories, matches, mine, distance, radius } from '../../../shared/model.js';
import { Icon, ErrorBox } from '../components/UI.jsx';
import { Photo } from '../components/Photo.jsx';
import { CityMap } from '../map/CityMap.jsx';
export function NewReport({ rows, user, send, back, error, busy, category = 'snow' }) {
  const [draft, setDraft] = useState({
    category,
    title: '',
    description: '',
    address: '',
    lat: '',
    lng: '',
  });
  const update = (patch) => setDraft((prev) => ({ ...prev, ...patch }));
  const [hint, setHint] = useState('');
  const version = React.useRef(0);
  async function choose(p) {
    const request = ++version.current;
    const nearest = rows
      .map((r) => ({ ...r, meters: distance(r, p) }))
      .sort((a, b) => a.meters - b.meters)[0];
    const nearby = nearest?.meters < 100;
    update({
      lat: p.lat.toFixed(5),
      lng: p.lng.toFixed(5),
      address: nearby ? nearest.address : '',
    });
    setHint(nearby ? 'Адрес ближайшей заявки. Проверьте номер дома.' : 'Уточните адрес вручную.');
    if (standalone || !navigator.onLine || p.scheme) return;
    let address;
    let source = 'Яндекс Карты';
    if (window.ymaps?.geocode) {
      try {
        const result = await window.ymaps.geocode([p.lat, p.lng], { results: 1 });
        address = result.geoObjects.get(0)?.getAddressLine();
      } catch {
        // При отказе провайдера сохраняем возможность ввода вручную.
      }
    }
    if (request !== version.current) return;
    if (!address) {
      source = '© OpenStreetMap contributors';
      try {
        ({ address } = await api('/address', { lat: p.lat, lng: p.lng }));
      } catch {
        return;
      }
    }
    if (request === version.current && address && address.length <= 140) {
      update({ address });
      setHint(source + '. Проверьте номер дома.');
    }
  }
  // Пока координаты вводятся вручную, не передаём карте неполную точку.
  const lat = Number(draft.lat);
  const lng = Number(draft.lng);
  const inCity =
    lat >= bounds.south && lat <= bounds.north && lng >= bounds.west && lng <= bounds.east;
  const point = inCity ? { category: draft.category, lat, lng } : null;
  const similar = point ? matches(rows, point) : [];
  function example() {
    version.current++;
    setHint('');
    update({
      category: 'snow',
      title: 'Переход завален снегом',
      address: 'пр. Ленина, 45',
      description: 'Сугроб перекрывает выход на пешеходный переход. Просьба расчистить проход.',
      lat: '61.25080',
      lng: '73.39470',
    });
  }
  return (
    <div className="editor layout">
      <form
        className="card fields"
        onSubmit={(e) => {
          e.preventDefault();
          send('create', { ...draft, ...point });
        }}
      >
        <div className="row">
          <button type="button" className="plain" onClick={back}>
            <Icon name="ArrowLeft" />
            Назад
          </button>
          <button type="button" className="link" onClick={example}>
            Заполнить пример
          </button>
        </div>
        <h2>Новое обращение</h2>
        <label>
          Категория
          <select value={draft.category} onChange={(e) => update({ category: e.target.value })}>
            {Object.entries(categories).map(([id, c]) => (
              <option value={id} key={id}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label>
          Название
          <input
            required
            minLength={4}
            maxLength={90}
            value={draft.title}
            placeholder="Например, не горит фонарь"
            onChange={(e) => update({ title: e.target.value })}
          />
        </label>
        <label>
          Адрес
          <input
            required
            minLength={4}
            maxLength={140}
            value={draft.address}
            placeholder="Улица и номер дома"
            onChange={(e) => {
              version.current++;
              setHint('');
              update({ address: e.target.value });
            }}
          />
          <small role="status">{hint}</small>
        </label>
        <label>
          Описание
          <textarea
            required
            minLength={10}
            maxLength={1200}
            rows={3}
            value={draft.description}
            placeholder="Что произошло и где именно?"
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>
        <Photo onChange={(photo) => update({ photo })} />
        <div className="coord">
          <label>
            Широта
            <input
              type="number"
              step="any"
              min={bounds.south}
              max={bounds.north}
              placeholder="На карте"
              required
              value={draft.lat}
              onChange={(e) => {
                version.current++;
                setHint('Проверьте адрес после изменения координат.');
                update({ lat: e.target.value });
              }}
            />
          </label>
          <label>
            Долгота
            <input
              type="number"
              step="any"
              min={bounds.west}
              max={bounds.east}
              placeholder="На карте"
              required
              value={draft.lng}
              onChange={(e) => {
                version.current++;
                setHint('Проверьте адрес после изменения координат.');
                update({ lng: e.target.value });
              }}
            />
          </label>
        </div>
        <small>Нажмите на карту или укажите координаты. На карте улиц координаты могут передаваться сервису поиска адреса. Проверьте номер дома.</small>
        {similar.length > 0 && (
          <div className="suggest">
            <strong>Рядом уже сообщали · до {radius} м</strong>
            {similar.map((r) => (
              <div key={r.id} className="candidate">
                <b>
                  № {r.id} · {r.title}
                </b>
                <small>
                  {r.address} · {Math.round(distance(r, point))} м
                </small>
                <p>{r.description}</p>
                {mine(r, user) ? (
                  <small>Вы уже участвуете</small>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    className="primary"
                    onClick={() => send('join', { id: r.id })}
                  >
                    Присоединиться
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <ErrorBox text={error} />
        <button className="primary full" disabled={busy}>
          {similar.length ? 'Это другая проблема, создать заявку' : 'Отправить обращение'}
        </button>
      </form>
      <div className="location">
        <CityMap rows={rows.filter((r) => r.status !== 'done')} point={point} choose={choose} />
      </div>
    </div>
  );
}
