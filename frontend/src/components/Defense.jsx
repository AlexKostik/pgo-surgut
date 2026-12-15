import React, { useState, useRef } from 'react';
import QRCode from 'qrcode';
import { accounts, roles } from '../../../shared/model.js';
import { api, standalone } from '../api.js';

export function Gate({ error, busy, unlock }) {
  return (
    <main className="card gate">
      <small>ПГО · Сургут</small>
      <h1>Учебный стенд</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          unlock(e.currentTarget.elements.code.value.trim());
        }}
      >
        <label>
          Код показа
          <input required type="password" autoComplete="off" name="code" />
        </label>
        <p role="alert">{error}</p>
        <button className="primary" disabled={busy}>
          Открыть стенд
        </button>
      </form>
      <a href="/PGO.html">Открыть автономный пример без кода</a>
    </main>
  );
}
export function Defense({ switchRole, lock }) {
  const panel = useRef(null);
  const [status, setStatus] = useState(null);
  const [qr, setQR] = useState('');
  const web = location.protocol !== 'file:';
  const link =
    web && !['127.0.0.1', 'localhost'].includes(location.hostname)
      ? location.origin + (standalone ? '/PGO.html' : '/')
      : 'https://pgo-surgut-demo.alexokostik.chatgpt.site/';
  async function show() {
    panel.current.showModal();
    QRCode.toDataURL(link, { width: 176, margin: 4 }).then(setQR);
    if (!standalone) {
      setStatus(null);
      try {
        setStatus(await api('/health'));
      } catch {
        setStatus({ ok: false });
      }
    }
  }
  return (
    <>
      <button className="demo-open" onClick={show} aria-label="Режим защиты" title="Режим защиты">
        Показ
      </button>
      <dialog className="demo-panel" ref={panel} aria-label="Режим защиты">
        <button style={{ float: 'right' }} className="link" onClick={() => panel.current.close()}>
          Закрыть
        </button>
        <h2>Режим защиты</h2>
        <p>
          {standalone
            ? '5.1 · Данные только в этом браузере'
            : !status
              ? 'Проверяем базу…'
              : status.ok
                ? status.version +
                  ' · ' +
                  (status.database === 'postgres' ? 'PostgreSQL' : 'SQLite') +
                  ' на связи'
                : 'База недоступна'}
        </p>
        {accounts.map((u) => (
          <button
            key={u.login}
            className="demo-role"
            onClick={() => {
              panel.current.close();
              switchRole(u.login);
            }}
          >
            {u.name}
            <small>{roles[u.role]}</small>
          </button>
        ))}
        <p>Используйте только вымышленные данные. При смене роли черновик закроется.</p>
        {qr && <img width="176" height="176" src={qr} alt="QR для телефона" />}
        <a href={link}>{link}</a>
        {web && (
          <a href="/PGO.html" download>
            Скачать автономную версию
          </a>
        )}
        {status?.protected && (
          <>
            <a target="_blank" rel="noopener" href="/api/slides">
              Презентация · PDF
            </a>
            <a target="_blank" rel="noopener" href="/api/report">
              Отчёт · PDF
            </a>
            <button className="secondary" onClick={lock}>
              Закрыть доступ на устройстве
            </button>
          </>
        )}
      </dialog>
    </>
  );
}
