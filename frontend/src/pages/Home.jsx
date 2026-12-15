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

export function Home({ user, start, busy, logout, error }) {
  const name = user?.name || 'Войти';
  return (
    <>
      <header className="home-header">
        <div className="header-inner">
          <Brand />
          <nav aria-label="Навигация по главной">
            <a href="#categories">Категории</a>
            <a href="#steps">Как это работает</a>
            <button type="button" disabled={busy} onClick={() => start('all')}>
              Все обращения
            </button>
          </nav>
          <div className="inline">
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
              Сообщите о проблеме в городе, поддержите обращение соседа или узнайте, как идут
              работы.
            </p>
            <div className="home-actions">
              <button className="primary" disabled={busy} onClick={() => start('new')}>
                <Icon name="Plus" size={20} />
                Подать обращение
              </button>
              <button className="secondary" disabled={busy} onClick={() => start('map')}>
                <Icon name="Map" />
                Карта обращений
              </button>
            </div>
          </div>
        </section>

        <section id="categories" className="home-section">
          <h2>О чём хотите сообщить?</h2>
          <div className="topics">
            {Object.entries(categories).map(([id, label]) => (
              <button key={id} disabled={busy} onClick={() => start('new', id)}>
                <TypeIcon category={id} />
                <strong>{label}</strong>
                <Icon name="ChevronRight" size={17} />
              </button>
            ))}
          </div>
        </section>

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
        {standalone && !user && (
          <button className="link" onClick={() => {
            if (confirm('Удалить локальные учебные обращения, изменения профилей и оценки ПГО в этом браузере?')) {
              resetDemo();
              start('all');
            }
          }}>Начать показ заново</button>
        )}
        <footer>
          <span>ПГО · Учебный проект СурГУ</span>
          <span>Обращения не передаются в городские службы.</span>
        </footer>
      </main>
    </>
  );
}
