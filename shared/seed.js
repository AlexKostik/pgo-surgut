import { accounts, applyAction, day } from './model.js';

const samples = [
  [
    'yard',
    'Сломана спинка скамейки',
    'ул. Университетская, 7',
    61.2447,
    73.4144,
    'Одна из досок отошла от крепления. Скамейка у входа в сквер.',
    2,
  ],
  [
    'snow',
    'Наледь на ступенях',
    'ул. Энгельса, 10',
    61.2475,
    73.3914,
    'Наледь на лестнице у пешеходной дорожки. Нужна обработка песком.',
    1,
  ],
  [
    'waste',
    'Переполнены контейнеры',
    'ул. Профсоюзов, 20',
    61.2641,
    73.3792,
    'Контейнеры полные, пакеты уже стоят на тротуаре у дома.',
    2,
  ],
  [
    'roads',
    'Яма на съезде во двор',
    'ул. 30 лет Победы, 44',
    61.2612,
    73.4368,
    'На повороте во двор рядом с остановкой глубокая яма в асфальте.',
    1,
  ],
  [
    'light',
    'Темно у пешеходного перехода',
    'пр. Мира, 32',
    61.2574,
    73.4019,
    'Два фонаря не включаются вечером. Переход почти не видно.',
    0,
  ],
  [
    'yard',
    'Повреждено ограждение',
    'ул. Гагарина, 12',
    61.2428,
    73.3781,
    'Секция ограждения наклонилась и мешает идти по тротуару.',
    0,
  ],
  [
    'snow',
    'Сугроб у остановки',
    'ул. Ленина, 28',
    61.2498,
    73.4037,
    'Снег после уборки дороги мешает подойти к остановке автобуса.',
    0,
  ],
];
export function seed(now = Date.now()) {
  const list = [];
  for (const [i, row] of samples.entries()) {
    const [category, title, address, lat, lng, description, stage] = row;
    const time = now - (samples.length - i) * 12 * 3600000;
    let r = applyAction(
      list,
      accounts[i % 2],
      'create',
      { category, title, address, lat, lng, description },
      time,
    );
    const worker = accounts[['snow', 'roads'].includes(category) ? 3 : 4];
    const replace = (actor, op, extra, delta) => {
      r = applyAction([...list, r], actor, op, { id: r.id, ...extra }, time + delta);
    };
    if (i === 0 || i === 4) replace(accounts[1], 'join', {}, 60000);
    if (stage)
      replace(
        accounts[2],
        'assign',
        { worker: worker.login, due: day(time + (i ? 5 : 1) * 86400000) },
        120000,
      );
    if (stage === 2) replace(worker, 'start', {}, 180000);
    list.push(r);
  }
  return list;
}

// Архив нужен только на новом стенде и в автономном примере.
export function historySamples(now = Date.now()) {
  const archive = [];
  for (const [i, days] of [86, 77, 64, 55, 49, 42, 36, 31, 23, 16, 10, 6].entries()) {
    const time = now - days * 86400000;
    const r = seed(time)[i % 7];
    r.id = 901 + i;
    r.status = 'new';
    r.due = null;
    r.worker = null;
    r.participants = [];
    r.events = r.events.slice(0, 1);
    const worker = accounts[['roads', 'snow'].includes(r.category) ? 3 : 4];
    let row = r;
    function act(actor, op, extra, minutes) {
      row = applyAction([row], actor, op, { id: r.id, ...extra }, time + minutes * 60000);
    }
    act(accounts[2], 'assign', { worker: worker.login, due: day(time + 86400000) }, 1);
    act(worker, 'start', {}, 30);
    act(
      worker,
      'finish',
      { note: 'Учебный пример из архива. Работа выполнена.', photo: archivePhoto },
      80 + i * 12,
    );
    act(
      accounts.find((a) => a.login === r.author),
      'rate',
      { stars: i % 3 ? 5 : 4 },
      300,
    );
    archive.push(row);
  }
  return archive;
}
const archivePhoto =
  'data:image/png;base64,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';
