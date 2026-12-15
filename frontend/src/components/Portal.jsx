import React, { useState } from 'react';
import { Brand, Icon } from './UI.jsx';
import { standalone } from '../api.js';

export function Theme() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark');
  const label = dark ? 'Светлая тема' : 'Тёмная тема';
  return (
    <button
      type="button"
      className="theme"
      title={label}
      aria-label={label}
      onClick={() => {
        const theme = dark ? 'light' : 'dark';
        document.documentElement.dataset.theme = theme;
        try {
          localStorage.setItem('pgo-theme', theme);
        } catch {}
        setDark(!dark);
      }}
    >
      <span aria-hidden="true">{dark ? '☀' : '☾'}</span>
    </button>
  );
}

export function Loading() {
  return (
    <div role="status" className="progress">
      <span>Загрузка…</span>
    </div>
  );
}

export function Footer({ home }) {
  return (
    <footer className="portal-footer">
      <div>
        <Brand />
        <p>Учебный проект СурГУ. Обращения не передаются городским службам.</p>
      </div>
      <div>
        {home ? (
          <>
            <a href="#about">О портале</a>
            <a href="#faq">Частые вопросы</a>
            <a href="#steps">Как это работает</a>
          </>
        ) : (
          <button onClick={() => window.scrollTo(0, 0)}>Наверх ↑</button>
        )}
        <a href="https://github.com/AlexKostik/pgo-surgut" target="_blank" rel="noreferrer">
          GitHub ↗
        </a>
      </div>
      <small>
        Сургут, UTC+5
        <br />
        {standalone ? 'Автономная демонстрация' : 'Учебные данные'}
      </small>
    </footer>
  );
}

export function Failure({ code = 500, retry }) {
  return (
    <main className="failure">
      <Brand />
      <strong>{code}</strong>
      <h1>{code === 404 ? 'Страница не найдена' : 'Сервер временно недоступен'}</h1>
      <p>
        {code === 404
          ? 'Проверьте ссылку или вернитесь к обращениям.'
          : 'Попробуйте ещё раз через минуту.'}
      </p>
      <div className="inline">
        {retry && (
          <button className="primary" onClick={retry}>
            <Icon name="RefreshCw" />
            Попробовать снова
          </button>
        )}
        <a className="secondary" href={standalone ? location.pathname : '/'}>
          На главную
        </a>
      </div>
    </main>
  );
}

export function Comparison({ before, after, demo = false }) {
  const [value, setValue] = useState(50);
  return (
    <div className={'comparison' + (demo ? ' demo-pair' : '')} style={{ '--split': value + '%' }}>
      <img className="after" src={after} alt="После выполнения работы" />
      <img className="before" src={before} alt="До начала работы" />
      <span>До</span>
      <span>После</span>
      <div className="divider" aria-hidden="true">
        <b>↔</b>
      </div>
      <input
        type="range"
        min="0"
        max="100"
        value={value}
        aria-label="Сравнить фотографии до и после"
        aria-valuetext={'До ' + value + ' %, после ' + (100 - value) + ' %'}
        onChange={(e) => setValue(Number(e.target.value))}
      />
    </div>
  );
}
