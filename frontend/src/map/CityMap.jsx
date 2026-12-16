import React, { useEffect, useState } from 'react';
import { statuses } from '../../../shared/model.js';
import { api, standalone } from '../api.js';
import { Icon } from '../components/UI.jsx';
import { Scheme } from './Scheme.jsx';
import { StreetMap } from './StreetMap.jsx';
import { YandexMap, loadYandex } from './YandexMap.jsx';

export function CityMap({ rows, ...rest }) {
  const active = React.useMemo(() => rows.filter((r) => r.status !== 'done'), [rows]);
  const props = { ...rest, rows: active };
  const [provider, setProvider] = useState(standalone || !navigator.onLine ? 'scheme' : 'loading');
  const [yandex, setYandex] = useState(null);
  const scheme = provider === 'scheme';

  useEffect(() => {
    if (provider !== 'loading') return;
    let active = true;
    async function connect() {
      try {
        const { yandexKey } = await api('/config');
        if (!active) return;
        if (!yandexKey) return setProvider('osm');
        const maps = await loadYandex(yandexKey);
        if (active) {
          setYandex(maps);
          setProvider('yandex');
        }
      } catch {
        if (active) setProvider('osm');
      }
    }
    connect();
    return () => {
      active = false;
    };
  }, [provider]);

  function renderMap() {
    if (scheme)
      return (
        <Scheme {...props} choose={props.choose && ((p) => props.choose({ ...p, scheme: true }))} />
      );
    if (provider === 'yandex')
      return <YandexMap {...props} maps={yandex} onFailure={() => setProvider('osm')} />;
    if (provider === 'osm') return <StreetMap {...props} onFailure={() => setProvider('scheme')} />;
    return (
      <div className="map-loading" role="status">
        Загружаем карту…
      </div>
    );
  }

  return (
    <div className="map-box">
      <div className="map-area">
        {renderMap()}
        {!standalone && (
          <button
            className="switch"
            type="button"
            onClick={() => setProvider(scheme ? 'loading' : 'scheme')}
          >
            <Icon name={scheme ? 'Map' : 'SlidersHorizontal'} size={16} />{' '}
            {scheme ? 'Карта улиц' : 'Схема'}
          </button>
        )}
      </div>
      {!props.choose && (
        <div className="legend" role="group" aria-label="Фильтр по статусу на карте">
          {props.status === 'done' && <small>Выполненные обращения доступны в списке.</small>}
          {Object.entries(statuses)
            .filter(([id]) => id !== 'done')
            .map(([id, label]) => (
              <button
                type="button"
                className={id}
                key={id}
                aria-pressed={props.status === id}
                onClick={() => props.onStatus(props.status === id ? '' : id)}
              >
                <i />
                {label}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
