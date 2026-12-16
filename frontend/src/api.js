import {
  accounts,
  applyAction,
  visible,
  check,
  registration,
  profileName,
} from '../../shared/model.js';
import { overview } from '../../shared/overview.js';
import { seed, historySamples } from '../../shared/seed.js';

export const standalone =
  location.protocol === 'file:' || document.documentElement.dataset.demo === 'true';
let demoUser = null;
const profiles = accounts.map((u) => ({ ...u }));
const passwords = new Map();

let memory;
const key = 'pgo-defense-v2';
function loadDemo() {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch {
    /* В режиме file браузер может отключить хранилище. */
  }
  return (memory ??= [...historySamples(), ...seed()]);
}

// Интерактивный пример для автономного файла и публичной копии.
function demo(path, data) {
  if (path === '/overview') return overview(loadDemo().filter((r) => !r.deleted_at));
  if (path === '/session') return { user: demoUser };
  if (path === '/register') {
    const u = registration(data);
    check(!profiles.some((x) => x.login === u.login), 'Логин занят.');
    profiles.push(u);
    passwords.set(u.login, data.password);
    demoUser = u;
    return { user: u };
  }
  if (path === '/login') {
    const user = profiles.find((u) => u.login === data.login.trim().toLowerCase());
    check(
      user && data.password === (passwords.get(user.login) ?? 'surgut-demo'),
      'Логин или пароль не подошёл.',
    );
    demoUser = user;
    return { user };
  }
  if (path === '/logout') {
    demoUser = null;
    return {};
  }
  check(demoUser, 'Войдите в систему.');
  if (path === '/profile') {
    demoUser = { ...demoUser, name: profileName(data.name) };
    profiles[profiles.findIndex((u) => u.login === demoUser.login)] = demoUser;
    return { user: demoUser };
  }
  if (path === '/users') {
    check(demoUser.role === 'dispatcher', 'Недостаточно прав.');
    return profiles.slice();
  }
  const rows = loadDemo();
  if (path === '/trash') {
    check(demoUser.role === 'dispatcher', 'Недостаточно прав.', 403);
    return rows
      .filter((r) => r.deleted_at)
      .map(({ id, title, address, deleted_at }) => ({ id, title, address, deleted_at }))
      .sort((a, b) => b.deleted_at.localeCompare(a.deleted_at));
  }
  if (!data) return visible(rows, demoUser);
  const [, , id, action] = path.split('/');
  const r = applyAction(rows, demoUser, action || 'create', { ...data, id: Number(id) });
  const next = [r, ...rows.filter((row) => row.id !== r.id)].sort((a, b) => b.id - a.id);
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch (error) {
    if (error.name === 'QuotaExceededError')
      throw Error('Хранилище заполнено. Откройте серверную версию.');
  }
  memory = next;
  return action === 'delete' ? { id: r.id } : r;
}
export async function api(path, data) {
  if (standalone) return demo(path, data);
  const response = await fetch(
    '/api' + path,
    data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (response.status >= 500)
    throw Object.assign(Error('Временная ошибка сервера.'), { status: response.status });
  if (response.status === 423) window.dispatchEvent(new Event('pgo-locked'));
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status });
  return result;
}

export async function compress(file) {
  if (!file) return null;
  check(
    ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 10 * 1024 * 1024,
    'Выберите JPEG, PNG или WebP до 10 МБ.',
  );
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.78);
  } catch {
    throw Error('Не удалось прочитать изображение. Выберите другое фото.');
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

// Сбрасываем только учебные данные ПГО в текущем браузере.
export function resetDemo() {
  if (!standalone || demoUser) return;
  try {
    localStorage.removeItem(key);
    for (const profile of profiles) localStorage.removeItem('seen:' + profile.login);
  } catch {
    // Без доступа к хранилищу достаточно очистить данные вкладки.
  }
  memory = [...historySamples(), ...seed()];
  profiles.splice(0, profiles.length, ...accounts.map((u) => ({ ...u })));
  passwords.clear();
}
