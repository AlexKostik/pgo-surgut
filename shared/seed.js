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
