import { Comparison } from '../components/Portal.jsx';
import { Feedback } from './Account.jsx';
import React, { useState } from 'react';
import { accounts, categories, labels, mine, day } from '../../../shared/model.js';
import { Icon, TypeIcon, Status, Due, ErrorBox } from '../components/UI.jsx';
import { Photo } from '../components/Photo.jsx';
function ActionForm({ r, user, send, busy }) {
  const [worker, setWorker] = useState('roads');
  const [due, setDue] = useState(day(Date.now() + 2 * 86400000));
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState(null);
  let action;
  if (user.role === 'resident' && !mine(r, user) && r.status !== 'done') action = 'join';
  if (user.role === 'dispatcher') action = { new: 'assign', done: 'reopen' }[r.status];
  if (user.role === 'worker' && r.worker === user.login)
    action = { assigned: 'start', working: 'finish' }[r.status];
  if (!action) return null;
  const caption = {
    join: 'Присоединиться',
    assign: 'Назначить исполнителя',
    start: 'Взять в работу',
    finish: 'Завершить работу',
    reopen: 'Вернуть в работу',
  }[action];
  return (
    <form
      className="actions"
      onSubmit={(e) => {
        e.preventDefault();
        send(action, { id: r.id, worker, due, note, photo });
      }}
    >
      {action === 'join' && <p>Та же проблема? Получайте обновления по этой заявке.</p>}
      {action === 'assign' && (
        <label>
          Исполнитель
          <select value={worker} onChange={(e) => setWorker(e.target.value)}>
            {accounts
              .filter((u) => u.role === 'worker')
              .map((u) => (
                <option value={u.login} key={u.login}>
                  {u.name}
                </option>
              ))}
          </select>
        </label>
      )}
      {['assign', 'reopen'].includes(action) && (
        <label>
          Срок выполнения
          <input
            type="date"
            required
            min={day()}
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
        </label>
      )}
      {['finish', 'reopen'].includes(action) && (
        <label>
          {action === 'finish' ? 'Что сделано' : 'Причина возврата'}
          <textarea
            rows={3}
            minLength={5}
            maxLength={800}
            required
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      )}
      {action === 'finish' && <Photo required onChange={setPhoto} />}
      <button className="primary full" disabled={busy || (action === 'finish' && !photo)}>
        {caption}
      </button>
    </form>
  );
}

const displayTime = (time) =>
  new Date(time).toLocaleString('ru-RU', {
    timeZone: 'Asia/Yekaterinburg',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
export function Detail({ r, user, send, back, error, busy }) {
  const last = r.events.findLast((e) => e.kind === 'done');
  return (
    <div className="layout detail">
      <div className="card fields">
        <div className="row">
          <button className="plain" onClick={back}>
            <Icon name="ArrowLeft" />К списку
          </button>
          <Status r={r} />
        </div>
        <div className="inline">
          <TypeIcon category={r.category} />
          <small>
            № {r.id} · {categories[r.category]}
          </small>
        </div>
        <h2>{r.title}</h2>
        <div className="address">
          <Icon name="MapPin" />
          {r.address}
        </div>
        <small>
          {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
        </small>
        <a
          className="map-link"
          href={`https://yandex.ru/maps/?ll=${r.lng},${r.lat}&z=17&pt=${r.lng},${r.lat},pm2rdm`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Открыть в Яндекс Картах ↗
        </a>
        <p className="description">{r.description}</p>
        {r.events[0].photo && (
          <img className="evidence" src={r.events[0].photo} alt="Фото проблемы" />
        )}
        <div className="facts">
          <span className="inline">
            <Icon name="Users" />
            Участники · {1 + r.participants.length}
          </span>
          {user.role === 'resident' && mine(r, user) && <span className="ok">Вы участвуете</span>}
          {r.worker && (
            <span className="inline">
              <Icon name="HardHat" />
              {accounts.find((u) => u.login === r.worker)?.name}
            </span>
          )}
          <Due r={r} />
        </div>
        {r.status === 'done' && (
          <div className="result">
            <strong>Результат работ</strong>
            <p>{last.note}</p>
            <img className="evidence" src={last.photo} alt="Фото результата" />
            {r.events[0].photo && (
              <details>
                <summary>Сравнить до и после</summary>
                <Comparison before={r.events[0].photo} after={last.photo} />
              </details>
            )}
          </div>
        )}
        <ActionForm key={r.id + '-' + r.status} {...{ r, user, send, busy }} />
        <Feedback key={r.id} {...{ r, user, send, busy }} />
        {user.role === 'dispatcher' && (
          <button
            type="button"
            className="plain delete-report"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  'Удалить обращение № ' +
                    r.id +
                    ' «' +
                    r.title +
                    '»?\nОно исчезнет у всех пользователей. Вернуть его можно в разделе «Управление» → «Корзина».',
                )
              )
                send('delete', { id: r.id });
            }}
          >
            Удалить обращение
          </button>
        )}
        <ErrorBox text={error} />
      </div>
      <section className="card journal">
        <h2>История обращения</h2>
        <ol>
          {r.events
            .slice()
            .reverse()
            .map((e, i) => (
              <li key={i}>
                <small>{displayTime(e.created)}</small>
                <strong>{labels[e.kind]}</strong>
                <p>{e.note}</p>
                {e.kind === 'done' && e !== last && (
                  <img className="preview" src={e.photo} alt="Предыдущий результат" />
                )}
              </li>
            ))}
        </ol>
      </section>
    </div>
  );
}
