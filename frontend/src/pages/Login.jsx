import React, { useState } from 'react';
import { Icon, Brand, ErrorBox } from '../components/UI.jsx';
import { accounts, roles } from '../../../shared/model.js';
import { standalone } from '../api.js';
function CityArt() {
  return (
    <svg className="city-art" aria-hidden="true" viewBox="0 0 700 340" fill="none">
      <g fill="#234365">
        {[
          42, 67, 48, 44, 74, 111, 85, 54, 93, 61, 40, 58, 87, 75, 93, 65, 41, 95, 54, 66, 100, 64,
          76, 45, 95, 54,
        ].map((h, i) => (
          <g key={i}>
            <rect x={i * 28} y={260 - h} width="26" height={h} />
            {Array.from({ length: Math.floor(h / 16) }, (_, j) => (
              <rect
                key={j}
                x={i * 28 + 6}
                y={267 - h + j * 12}
                width={i % 3 === 0 ? 13 : 5}
                height="4"
                fill={(i + j) % 5 === 0 ? '#ffc985' : '#385875'}
              />
            ))}
          </g>
        ))}
      </g>
      <path d="M0 265H700V340H0Z" fill="#18446c" />
      <path
        d="M0 285L330 272M130 314L483 289M376 332L674 305M470 290L696 273"
        stroke="#326292"
        strokeWidth="3"
      />
      <g stroke="#86b4ff" strokeWidth="1.5">
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={'M' + (60 + i * 26) + ' 236L422 ' + (32 + i * 12) + 'L' + (686 - i * 18) + ' 236'}
          />
        ))}
      </g>
      <path d="M419 269L422 14L438 269M0 239H700" stroke="#d8eaff" strokeWidth="7" />
      <path d="M0 234H700" stroke="#ffc985" strokeWidth="2" />
      <circle cx="422" cy="12" r="4" fill="#ffb951" />
      <path d="M70 239V269M216 239V269M615 239V269" stroke="#8db0df" strokeWidth="11" />
    </svg>
  );
}
export function Login({ onLogin, error, busy, back }) {
  const [login, setLogin] = useState('anna');
  const [password, setPassword] = useState('surgut-demo');
  return (
    <div className="login">
      <section className="welcome">
        <Brand />
        <div className="intro">
          <small>СУРГУТ &nbsp; / &nbsp; ЮГРА</small>
          <h1>
            Портал городских
            <br />
            обращений
          </h1>
          <p>
            Отметьте проблему на карте, узнайте, кто за неё отвечает, и посмотрите результат работ.
          </p>
        </div>
        <CityArt />
      </section>
      <div className="login-body">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onLogin({ login, password });
          }}
        >
          <button type="button" className="plain to-home" disabled={busy} onClick={back}>
            <Icon name="ArrowLeft" /> На главную
          </button>
          <div className="demo-label">
            <Icon name="ShieldCheck" />
            Учебный проект СурГУ
          </div>
          <h2>Вход в портал</h2>
          <p>Выберите участника для демонстрации.</p>
          <div className="profiles">
            {accounts.map((u) => (
              <button
                type="button"
                aria-pressed={login === u.login}
                key={u.login}
                onClick={() => setLogin(u.login)}
              >
                <span className="avatar">
                  <Icon
                    name={
                      { resident: 'UserRound', dispatcher: 'ClipboardList', worker: 'HardHat' }[
                        u.role
                      ]
                    }
                  />
                </span>
                <span>
                  <strong>{u.name}</strong>
                  <small>{roles[u.role]}</small>
                </span>
                {u.login === login && <Icon name="CircleCheck" size={21} />}
              </button>
            ))}
          </div>
          <label>
            Пароль
            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <ErrorBox text={error} />
          <button className="primary full" disabled={busy}>
            Войти <Icon name="ArrowRight" />
          </button>
          <small>
            {standalone
              ? 'Автономная демонстрация. Изменения хранятся в этом браузере.'
              : 'Пароль для демонстрации уже введён.'}{' '}
            Заявки не передаются в городские службы.
          </small>
        </form>
      </div>
    </div>
  );
}
