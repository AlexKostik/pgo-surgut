import { bounds, check } from '../shared/model.js';

// Один ограничитель на весь учебный сервер. Только явный выбор точки.
export function addressLookup(endpoint, request = fetch) {
  const cache = new Map();
  let next = 0;
  return async ({ lat, lng } = {}) => {
    check(Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= bounds.south && lat <= bounds.north && lng >= bounds.west && lng <= bounds.east,
      'Выберите точку в пределах Сургута.');
    if (!endpoint) return null;
    const url = new URL(endpoint);
    url.search = new URLSearchParams({
      format: 'jsonv2', lat: lat.toFixed(5), lon: lng.toFixed(5), 'accept-language': 'ru',
    });
    if (cache.has(url.href)) return cache.get(url.href);
    if (Date.now() < next) return null;
    next = Date.now() + 1100;
    try {
      const response = await request(url, {
        headers: { 'User-Agent': 'PGO-Surgut/1.0 (+https://github.com/AlexKostik/pgo-surgut)' },
        signal: AbortSignal.timeout(3500),
        redirect: 'error',
      });
      if (!response.ok) return null;
      const { address } = await response.json();
      const street = address?.road || address?.pedestrian || address?.footway;
      const value = street && [street, address.house_number].filter(Boolean).join(', ');
      const result = value && value.length >= 4 && value.length <= 140 ? value : null;
      if (cache.size >= 500) cache.delete(cache.keys().next().value);
      cache.set(url.href, result);
      return result;
    } catch {
      return null;
    }
  };
}
