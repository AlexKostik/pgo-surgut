import { Theme, Footer } from '../components/Portal.jsx';
import { About, Activity, Numbers, useActivity } from './Activity.jsx';
import { standalone, resetDemo } from '../api.js';
import React from 'react';
import { categories } from '../../../shared/model.js';
import { Brand, Icon, TypeIcon, ErrorBox } from '../components/UI.jsx';

const steps = [
  ['Отметьте место', 'Выберите точку на карте, опишите проблему и при желании добавьте фото.'],
  ['Проверьте похожие заявки', 'Если о проблеме уже сообщили, присоединитесь к обращению соседа.'],
  [
    'Посмотрите результат',
    'Следите за статусом в разделе «Мои обращения». После выполнения там появится фотоотчёт.',
  ],
];

export function Home({ defense, user, rows, visit, start, busy, logout, error, workspace, filter }) {
  const [data, retry] = useActivity(user, rows);
  const name = user?.name || 'Войти';
  return (
    <>
      <header className="home-header">
        <div className="header-inner">
          <Brand />
          <nav aria-label="Навигация по главной">
            <a href="#categories">Категории</a>
            <a href="#activity">События</a>
            <a href="#about">О портале</a>
            <a href="#faq">Вопросы</a>
            <button type="button" disabled={busy} onClick={() => start('all')}>
              {workspace || 'Все обращения'}
            </button>
          </nav>
          <div className="inline">
            {defense}
            <Theme />
            <button
              className="access"
              disabled={busy}
              onClick={() => start(user ? 'profile' : 'all')}
            >
              <Icon name="UserRound" />
              <span>{name}</span>
            </button>
            {user && (
              <button className="square" aria-label="Выйти" onClick={logout}>
                <Icon name="LogOut" />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="home">
        <ErrorBox text={error} />
        <section className="panorama">
          <div className="hero-text">
            <div className="city-name">
              <Icon name="MapPin" size={17} /> Сургут
            </div>
            <h1>
              Портал городских
              <br />
              обращений
            </h1>
            <p>
              {workspace
                ? 'Просматривайте обращения на карте и отслеживайте ход работ.'
                : 'Сообщите о проблеме в городе, поддержите обращение соседа или узнайте, как идут работы.'}
            </p>
            <div className="home-actions">
              <button
                className="primary"
                disabled={busy}
                onClick={() => start(workspace ? 'all' : 'new')}
              >
                <Icon name={workspace ? 'List' : 'Plus'} size={20} />
                {workspace || 'Подать обращение'}
              </button>
              <button className="secondary" disabled={busy} onClick={() => start('map')}>
                <Icon name="Map" />
                Карта обращений
              </button>
            </div>
          </div>
        </section>

        <Numbers data={data} retry={retry} />
        <section id="categories" className="home-section">
          <h2>{workspace ? 'Обращения по категориям' : 'О чём хотите сообщить?'}</h2>
          <div className="topics">
            {Object.entries(categories).map(([id, label]) => (
              <button
                key={id}
                disabled={busy}
                onClick={() => (workspace ? filter('', id) : start('new', id))}
              >
                <TypeIcon category={id} />
                <strong>{label}</strong>
                <Icon name="ChevronRight" size={17} />
              </button>
            ))}
          </div>
        </section>

        <Activity {...{ data, rows, visit, busy }} />
        <section id="steps" className="home-section">
          <h2>Как это работает</h2>
          <ol className="steps">
            {steps.map(([title, text], i) => (
              <li key={title}>
                <span>{i + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <About />
        {standalone && !user && (
          <button
            className="link"
            onClick={() => {
              if (
                confirm(
                  'Удалить локальные учебные обращения, изменения профилей и оценки ПГО в этом браузере?',
                )
              ) {
                resetDemo();
                start('all');
              }
            }}
          >
            Начать показ заново
          </button>
        )}
        <Footer home />
      </main>
    </>
  );
}
