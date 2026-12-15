import React, { useEffect, useState } from 'react';
import { categories } from '../../../shared/model.js';
import { overview } from '../../../shared/overview.js';
import { api, standalone } from '../api.js';
import { Icon, Status, TypeIcon } from '../components/UI.jsx';
import { Comparison } from '../components/Portal.jsx';
import example from '../images/crossing.jpg';

const questions = [
  [
    'Кто увидит моё обращение?',
    'После входа жители и диспетчер видят общую карту и карточки. Исполнителю доступны только его задания. Используйте вымышленные данные и фотографии без лиц и номеров машин.',
  ],
  [
    'Что делать, если об этом уже сообщили?',
    'Выберите ту же категорию и отметьте место. Портал покажет открытые заявки в радиусе 150 метров. Если описание совпадает, нажмите «Присоединиться».',
  ],
  [
    'Как узнать, что работу выполнили?',
    'Откройте личный кабинет по имени в шапке. Из уведомления можно перейти к фотоотчёту и оценить работу.',
  ],
  [
    'Можно ли подать официальное обращение?',
    'Нет. Это учебная демонстрация. Для официального обращения воспользуйтесь каналами администрации города.',
  ],
];

export function About() {
  return (
    <section className="home-section help">
      <div id="about">
        <h2>О портале</h2>
        <p>
          ПГО — учебный проект Сургутского государственного университета. Здесь можно пройти весь
          путь городского обращения, от точки на карте до отчёта бригады.
        </p>
        <p>
          Если о проблеме сообщат несколько соседей, каждый сможет следить за одной общей работой.
        </p>
      </div>
      <div id="faq">
        <h2>Частые вопросы</h2>
        {questions.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function useActivity(user, rows) {
  const [data, setData] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (user) return;
    let active = true;
    async function refresh() {
      if (document.hidden) return;
      try {
        const next = await api('/overview');
        if (active) setData(next);
      } catch {
        if (active) setData(false);
      }
    }
    refresh();
    const id = !standalone && setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [user, attempt]);
  return [
    user ? overview(rows) : data,
    () => {
      setData(null);
      retry(attempt + 1);
    },
  ];
}

export function Numbers({ data, retry }) {
  if (data === false)
    return (
      <p className="unavailable">
        Сводка недоступна.{' '}
        <button className="link" onClick={retry}>
          Повторить
        </button>
      </p>
    );
  if (!data)
    return (
      <div className="skeleton" role="status">
        Загружаем сводку…
      </div>
    );
  return (
    <section className="numbers" aria-label="Показатели портала">
      {[
        [data.total, 'Всего обращений', 'ClipboardList'],
        [data.working, 'В работе', 'HardHat'],
        [data.completed, 'Выполнено', 'CircleCheck'],
      ].map(([n, label, icon]) => (
        <div key={label}>
          <Icon name={icon} size={24} />
          <b>{n.toLocaleString('ru-RU')}</b>
          <small>{label}</small>
        </div>
      ))}
    </section>
  );
}

export function Activity({ data, rows, visit, busy }) {
  function feed(title, items, empty) {
    return (
      <section className="feed card">
        <h2>{title}</h2>
        {items.length === 0 && (
          <div className="feed-empty">
            <Icon name="CircleCheck" size={34} />
            <p>{empty}</p>
            <a href="#steps">Как проходит работа</a>
          </div>
        )}
        {items.map((item) => {
          const row = rows.find((r) => r.id === item.id);
          return (
            <button key={item.id} disabled={busy} onClick={() => visit(item.id)}>
              <TypeIcon category={item.category} />
              <span>
                <strong>{row?.title || categories[item.category]}</strong>
                <small>
                  № {item.id} ·{' '}
                  {new Date(item.date).toLocaleString('ru-RU', {
                    timeZone: 'Asia/Yekaterinburg',
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </small>
              </span>
              <Status r={item} />
              <Icon name="ChevronRight" />
            </button>
          );
        })}
      </section>
    );
  }
  return (
    <div id="activity" className="home-section">
      {data && (
        <div className="feeds">
          {feed('Последние обращения', data.latest, 'Новых обращений пока нет.')}
          {feed('Недавно решено', data.resolved, 'Здесь появятся работы с фотоотчётом бригады.')}
        </div>
      )}
      <section className="showcase card">
        <Comparison demo before={example} after={example} />
        <div>
          <small>До и после · Учебный пример</small>
          <h2>Свободный проход к переходу</h2>
          <p>
            Жители сообщили о сугробе у дороги. Бригада расчистила подход и приложила снимок
            результата.
          </p>
          <p>Передвиньте разделитель, чтобы сравнить фотографии.</p>
          <small>Изображения созданы с помощью ИИ.</small>
        </div>
      </section>
    </div>
  );
}
