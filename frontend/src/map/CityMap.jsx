import React, { useEffect, useState } from 'react';
import { statuses } from '../../../shared/model.js';
import { api, standalone } from '../api.js';
import { Scheme } from './Scheme.jsx';
import { StreetMap } from './StreetMap.jsx';
import { YandexMap, loadYandex } from './YandexMap.jsx';

export function CityMap(props) {
  const [scheme, setScheme] = useState(standalone || !navigator.onLine);
  const [yandex, setYandex] = useState(null);

  useEffect(() => {
    if (scheme) return;
    let active = true;
    async function connect() {
      try {
        const { yandexKey } = await api('/config');
        if (!active || !yandexKey) return;
        const maps = await loadYandex(yandexKey);
        if (active) setYandex(maps);
      } catch {
        // Если ключ не задан или сервис недоступен, остаёмся на карте OpenStreetMap.
      }
    }
    connect();
    return () => {
      active = false;
    };
  }, [scheme]);

  function renderMap() {
    if (scheme) return <Scheme {...props} />;
    if (yandex) return <YandexMap {...props} maps={yandex} onFailure={() => setYandex(null)} />;
    return <StreetMap {...props} onFailure={() => setScheme(true)} />;
  }

  return (
    <div className="map-box">
      {renderMap()}
      {!standalone && (
        <button className="switch" type="button" onClick={() => setScheme(!scheme)}>
          {scheme ? 'Карта улиц' : 'Схема'}
        </button>
      )}
      {!props.choose && (
        <div className="legend">
          {Object.entries(statuses).map(([id, label]) => (
            <span key={id}>
              <i className={id} />
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
