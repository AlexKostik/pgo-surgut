export const accounts = [
  { login: 'anna', name: 'Анна Орлова', role: 'resident' },
  { login: 'misha', name: 'Михаил Белов', role: 'resident' },
  { login: 'dispatch', name: 'Ольга Соколова', role: 'dispatcher' },
  { login: 'roads', name: 'Дорожная бригада', role: 'worker' },
  { login: 'service', name: 'Городская служба', role: 'worker' },
];
export const roles = { resident: 'Житель', dispatcher: 'Диспетчер', worker: 'Исполнитель' };
export const categories = {
  snow: 'Снег и лёд',
  roads: 'Дороги',
  light: 'Освещение',
  waste: 'Мусор',
  yard: 'Благоустройство',
  other: 'Другое',
};
export const statuses = {
  new: 'Новая',
  assigned: 'Назначена',
  working: 'В работе',
  done: 'Выполнена',
};
export const labels = { ...statuses, join: 'Житель присоединился', reopen: 'Возврат в работу' };
export const radius = 150;
export const bounds = { south: 61.18, north: 61.34, west: 73.23, east: 73.62 };
export const day = (ms = Date.now()) => new Date(ms + 5 * 3600000).toISOString().slice(0, 10);
export const late = (r) => r.status !== 'done' && !!r.due && r.due < day();
export const mine = (r, user) =>
  r.author === user.login || r.participants.some((x) => x.resident === user.login);
export const visible = (list, user) =>
  list.filter((r) => !r.deleted_at && (user.role !== 'worker' || r.worker === user.login));

export function distance(a, b) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
export function matches(list, point) {
  return list
    .filter(
      (r) => r.category === point.category && r.status !== 'done' && distance(r, point) <= radius,
    )
    .sort((a, b) => distance(a, point) - distance(b, point));
}
export function check(value, message, status = 400) {
  if (!value) throw Object.assign(new Error(message), { status });
}
function field(value, name, min, max) {
  check(
    typeof value === 'string' && value.trim().length >= min && value.trim().length <= max,
    name + ' должно содержать от ' + min + ' до ' + max + ' символов.',
  );
  return value.trim();
}
function imageData(src) {
  check(
    typeof src === 'string' &&
      src.length < 2100000 &&
      src.length >= 100 &&
      /^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]*={0,2}$/.test(src),
    'Нужно фото JPEG или PNG до 1,5 МБ.',
  );
  return src;
}
function deadline(value, now) {
  check(
    typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value &&
      value >= day(now),
    'Выберите существующую дату не раньше сегодняшней.',
  );
  return value;
}

// Возвращаем новую версию одной карточки. Записью в БД управляет сервер.
export function applyAction(list, user, action, data = {}, now = Date.now()) {
  const created = new Date(now).toISOString();
  const actor = user.login;
  const requireRole = (role) =>
    check(user.role === role, 'Для этой роли действие недоступно.', 403);
  const event = (kind, note, photo = null) => ({ kind, actor, note, photo, created });
  check(data && typeof data === 'object' && !Array.isArray(data), 'Неверный формат полей.');
  if (action === 'create') {
    requireRole('resident');
    const { category, lat, lng } = data;
    check(
      typeof category === 'string' && Object.hasOwn(categories, category),
      'Укажите категорию.',
    );
    check(
      Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= bounds.south &&
        lat <= bounds.north &&
        lng >= bounds.west &&
        lng <= bounds.east,
      'Отметьте точку в пределах схемы Сургута.',
    );
    return {
      id: list.reduce((n, r) => Math.max(n, r.id), 1000) + 1,
      author: actor,
      title: field(data.title, 'Название', 4, 90),
      address: field(data.address, 'Поле адреса', 4, 140),
      description: field(data.description, 'Описание', 10, 1200),
      category,
      lat,
      lng,
      created,
      status: 'new',
      worker: null,
      due: null,
      participants: [],
      events: [
        event('new', 'Обращение зарегистрировано.', data.photo ? imageData(data.photo) : null),
      ],
    };
  }
  const original = list.find((r) => r.id === data.id);
  if (action === 'delete' || action === 'restore') requireRole('dispatcher');
  check(original && (!original.deleted_at || action === 'restore'), 'Такого обращения нет.', 404);
  if (action === 'delete') return { ...original, deleted_at: created };
  if (action === 'restore') {
    check(original.deleted_at, 'Обращение уже восстановлено.', 409);
    const { deleted_at, ...restored } = original;
    return restored;
  }
  const r = { ...original, events: [...original.events], participants: [...original.participants] };
  const requireStatus = (status) =>
    check(r.status === status, 'Статус изменился. Обновите список.', 409);
  switch (action) {
    case 'moderate': {
      requireRole('dispatcher');
      const entry = r.feedback?.[data.index];
      check(Number.isInteger(data.index) && entry && !entry.stars, 'Выберите комментарий.');
      r.feedback = r.feedback.map((f) =>
        f === entry ? { ...f, note: 'Комментарий скрыт модератором' } : f,
      );
      break;
    }
    case 'comment':
    case 'rate': {
      check(
        user.role === 'dispatcher' || mine(r, user) || r.worker === actor,
        'Обсуждать могут только участники и сотрудники.',
        403,
      );
      const rating = action === 'rate';
      if (rating) {
        requireRole('resident');
        requireStatus('done');
        check(
          Number.isInteger(data.stars) && data.stars >= 1 && data.stars <= 5,
          'Оцените работу от 1 до 5.',
        );
        check(!currentRatings(r).some((f) => f.actor === actor), 'Вы уже оценили эту работу.', 409);
      }
      r.feedback = [
        ...(r.feedback || []),
        {
          actor,
          created,
          cycle: r.events.length,
          stars: rating ? data.stars : null,
          note: rating ? 'Оценка результата' : field(data.note, 'Сообщение', 1, 500),
        },
      ];
      break;
    }
    case 'join':
      requireRole('resident');
      check(r.status !== 'done', 'Работы уже завершены.', 409);
      check(!mine(r, user), 'Вы уже участвуете в обращении.', 409);
      r.participants.push({ resident: actor, joined: created });
      r.events.push(event('join', 'Ещё один житель сообщил о той же проблеме.'));
      break;
    case 'assign': {
      requireRole('dispatcher');
      requireStatus('new');
      const worker = accounts.find((x) => x.role === 'worker' && x.login === data.worker);
      check(worker, 'Выберите исполнителя из списка.');
      r.worker = worker.login;
      r.due = deadline(data.due, now);
      r.status = 'assigned';
      r.events.push(
        event('assigned', worker.name + '. Срок до ' + r.due.split('-').reverse().join('.') + '.'),
      );
      break;
    }
    case 'start':
    case 'finish':
      requireRole('worker');
      check(r.worker === actor, 'Задача назначена другому исполнителю.', 403);
      if (action === 'start') {
        requireStatus('assigned');
        r.status = 'working';
        r.events.push(event('working', 'Исполнитель приступил к работе.'));
      } else {
        requireStatus('working');
        r.status = 'done';
        r.events.push(
          event('done', field(data.note, 'Описание результата', 5, 800), imageData(data.photo)),
        );
      }
      break;
    case 'reopen':
      requireRole('dispatcher');
      requireStatus('done');
      r.due = deadline(data.due, now);
      r.status = 'working';
      r.events.push(
        event(
          'reopen',
          field(data.note, 'Обоснование возврата', 5, 800) +
            ' Новый срок до ' +
            r.due.split('-').reverse().join('.') +
            '.',
        ),
      );
      break;
    default:
      check(false, 'Неизвестная операция.', 404);
  }
  return r;
}

export function profileName(name) {
  return field(name, 'Имя', 2, 45);
}
export function registration(data) {
  const login = field(data?.login, 'Имя пользователя', 3, 28).toLowerCase();
  check(
    /^[a-z][a-z0-9_]*$/.test(login),
    'Начните с латинской буквы. Допускаются цифры и подчёркивание.',
  );
  check(
    typeof data.password === 'string' &&
      data.password.trim().length >= 8 &&
      data.password.length <= 128,
    'Пароль должен содержать от 8 до 128 символов.',
  );
  return { name: profileName(data.name), login, role: 'resident' };
}
export function currentRatings(r) {
  return (r.feedback || []).filter(
    (f) => f.stars && r.status === 'done' && f.cycle === r.events.length,
  );
}
