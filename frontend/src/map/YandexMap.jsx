import React, { useEffect, useRef } from 'react';

let loading;
export function loadYandex(key) {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(failed, 4500);
    function failed() {
      clearTimeout(timer);
      script.remove();
      loading = null;
      reject(new Error('Яндекс Карты недоступны'));
    }
    script.src = 'https://api-maps.yandex.ru/2.1/?lang=ru_RU&apikey=' + encodeURIComponent(key);
    script.onerror = failed;
    script.onload = () => {
      if (!window.ymaps?.ready) return failed();
      window.ymaps.ready(() => {
        clearTimeout(timer);
        resolve(window.ymaps);
      }, failed);
    };
    document.head.append(script);
  });
  return loading;
}

const colors = { new: 'blue', assigned: 'violet', working: 'orange', done: 'green' };

export function YandexMap({ maps, rows, point, choose, open, onFailure }) {
  const element = useRef(null);
  const mapRef = useRef(null);
  useEffect(() => {
    try {
      const map = new maps.Map(element.current, {
        center: [61.252, 73.4],
        zoom: 12,
        controls: ['zoomControl'],
      });
      mapRef.current = map;
      map.events.add('click', (event) => {
        const [lat, lng] = event.get('coords');
        choose?.({ lat, lng });
      });
      const observer = new ResizeObserver(() => map.container.fitToViewport());
      observer.observe(element.current);
      return () => {
        observer.disconnect();
        map.destroy();
      };
    } catch {
      onFailure();
    }
  }, []);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.geoObjects.removeAll();
    for (const row of rows) {
      const pin = new maps.Placemark(
        [row.lat, row.lng],
        { iconContent: String(row.id) },
        {
          preset: 'islands#' + (colors[row.status] || 'blue') + 'StretchyIcon',
        },
      );
      pin.events.add('click', () => (choose ? choose(row) : open(row.id)));
      map.geoObjects.add(pin);
    }
    if (point) {
      const coords = [point.lat, point.lng];
      map.geoObjects.add(new maps.Placemark(coords, {}, { preset: 'islands#redDotIcon' }));
      map.setCenter(coords);
    }
  }, [rows, point, choose, open]);
  return <div ref={element} className="tiles yandex" />;
}
