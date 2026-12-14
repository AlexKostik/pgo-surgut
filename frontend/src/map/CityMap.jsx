import React, { useEffect, useState } from 'react';
import { statuses } from '../../../shared/model.js';
import { api, standalone } from '../api.js';
import { Scheme } from './Scheme.jsx';
import { StreetMap } from './StreetMap.jsx';
import { YandexMap, loadYandex } from './YandexMap.jsx';

export function CityMap(props) {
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
    if (scheme) return <Scheme {...props} />;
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
      {renderMap()}
      {!standalone && (
        <button
          className="switch"
          type="button"
          onClick={() => setProvider(scheme ? 'loading' : 'scheme')}
        >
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
