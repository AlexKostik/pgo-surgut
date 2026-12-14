import React, { useEffect, useState } from 'react';
import { roles } from '../../shared/model.js';
import { api, standalone } from './api.js';
import { Brand, Icon, ErrorBox } from './components/UI.jsx';
import { Home } from './pages/Home.jsx';
import { Login } from './pages/Login.jsx';
import { NewReport } from './pages/NewReport.jsx';
import { Detail } from './pages/Report.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { Statistics } from './pages/Statistics.jsx';

const empty = { query: '', status: '', category: '' };
export function App() {
  const [user, setUser] = useState(null);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState('home');
  const [destination, setDestination] = useState('all');
  const [category, setCategory] = useState('snow');
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState(empty);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const resident = user?.role === 'resident';
  const allTitle = resident
    ? 'Все обращения'
    : user?.role === 'worker'
      ? 'Мои задания'
      : 'Очередь обращений';
  const current = rows.find((r) => r.id === selected);
  function open(id) {
    setSelected(id);
    setError('');
    window.scrollTo(0, 0);
  }
  function navigate(next) {
    open(null);
    setPage(next);
    setFilters(empty);
  }
  // Если посетитель ещё не вошёл, сохраняем его выбор до входа.
  function start(next, topic = 'snow') {
    setCategory(topic);
    setDestination(next);
    navigate(user ? next : 'login');
  }
  function reportError(err) {
    if (err.status === 401) {
      setUser(null);
      setRows([]);
      setDestination('all');
      navigate('login');
    }
    setError(
      err.message === 'Failed to fetch'
        ? 'Нет связи с сервером. Проверьте подключение.'
        : err.message,
    );
  }
  async function run(task) {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setRows(await api('/reports'));
  }
  async function login(credentials) {
    const { user: profile } = await api(credentials ? '/login' : '/session', credentials);
    if (profile) {
      setUser(profile);
      // Диспетчер и исполнитель сразу попадают в свою очередь.
      if (profile.role !== 'resident') navigate('all');
      else navigate(credentials ? destination : 'home');
      await refresh();
    }
  }
  async function logout() {
    await api('/logout', {});
    setUser(null);
    setRows([]);
    setToast('');
    setDestination('all');
    navigate('home');
  }
  useEffect(() => {
    run(() => login());
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  const send = (action, data) =>
    run(async () => {
      const r = await api(
        '/reports' + (action === 'create' ? '' : '/' + data.id + '/' + action),
        data,
      );
      setRows((prev) => [r, ...prev.filter((row) => row.id !== r.id)].sort((a, b) => b.id - a.id));
      if (page === 'new') setPage('mine');
      open(r.id);
      setToast(
        {
          create: 'Обращение зарегистрировано',
          join: 'Вы присоединились',
          assign: 'Исполнитель назначен',
          start: 'Задача принята',
          finish: 'Отчёт сохранён',
          reopen: 'Заявка возвращена в работу',
        }[action] +
          ' · № ' +
          r.id,
      );
    });
  if (page === 'home')
    return <Home error={error} user={user} start={start} busy={busy} logout={() => run(logout)} />;
  if (!user)
    return (
      <Login
        back={() => navigate('home')}
        error={error}
        busy={busy}
        onLogin={(data) => run(() => login(data))}
      />
    );
  const nav = [
    ['all', allTitle, 'List'],
    ...(resident ? [['mine', 'Мои обращения', 'UserRound']] : []),
    ['stats', 'Сводка', 'ChartNoAxesColumn'],
  ];
  const props = {
    user,
    rows,
    busy,
    error,
    send,
    back: () => (page === 'new' ? navigate('all') : open(null)),
  };

  function showPage() {
    if (current) return <Detail {...props} r={current} />;
    if (page === 'new') return <NewReport {...props} category={category} />;
    if (page === 'stats') {
      function filter(status, category) {
        navigate('all');
        setFilters({ query: '', status, category });
      }
      return (
        <>
          <ErrorBox text={error} />
          <Statistics rows={rows} filter={filter} />
        </>
      );
    }
    return (
      <Dashboard
        key={page}
        {...{ rows, page, user, allTitle, filters, setFilters, busy, error, open }}
        newReport={() => start('new')}
        refresh={() => run(refresh)}
      />
    );
  }

  return (
    <>
      <header>
        <div className="header-inner">
          {resident ? (
            <button
              className="home-button"
              aria-label="На главную"
              onClick={() => navigate('home')}
            >
              <Brand />
            </button>
          ) : (
            <Brand />
          )}
          <nav>
            {nav.map(([key, title, icon]) => (
              <button
                key={key}
                className={(page === 'map' ? 'all' : page) === key ? 'active' : ''}
                onClick={() => {
                  navigate(key);
                  run(refresh);
                }}
              >
                <Icon name={icon} />
                {title}
              </button>
            ))}
          </nav>
          <div className="account">
            <div>
              <strong>{user.name}</strong>
              <small>{roles[user.role]}</small>
            </div>
            <button title="Выйти" aria-label="Выйти" onClick={() => run(logout)}>
              <Icon name="LogOut" />
            </button>
          </div>
        </div>
      </header>
      <main>
        {showPage()}
        <footer>
          <span>ПГО · Учебный проект СурГУ</span>
          <span>
            {standalone ? 'Автономная демонстрация' : 'Демонстрационные данные'} · Сургут, UTC+5
          </span>
        </footer>
      </main>
      {toast && (
        <div className="toast" role="status">
          <Icon name="CircleCheck" />
          {toast}
        </div>
      )}
    </>
  );
}
