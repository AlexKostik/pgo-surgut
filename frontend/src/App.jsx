import { Defense, Gate } from './components/Defense.jsx';
import { Footer, Theme, Failure, Loading } from './components/Portal.jsx';
import { Admin } from './pages/Admin.jsx';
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

import { Account, notices } from './pages/Account.jsx';
const empty = { query: '', status: '', category: '' };
export function App() {
  const [busy, setBusy] = useState(true);
  return (
    <>
      {busy && <Loading />}
      <Portal busy={busy} setBusy={setBusy} />
    </>
  );
}

function Portal({ busy, setBusy }) {
  const [locked, setLocked] = useState(false);
  const [user, setUser] = useState(null);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState('home');
  const [destination, setDestination] = useState('all');
  const [category, setCategory] = useState('snow');
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState(empty);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [pendingReport, setPendingReport] = useState(null);
  const [failed, setFailed] = useState(false);
  const [read, setRead] = useState('');
  const notifications = user ? notices(rows, user) : [];
  const latest = notifications[0]?.created || '';
  useEffect(() => {
    if (!user) return;
    try {
      setRead(localStorage.getItem('seen:' + user.login) || '');
    } catch {}
    if (standalone) return;
    let active = true;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const data = await api('/reports');
        if (active) setRows(data);
      } catch (err) {
        if (active && [401, 423].includes(err.status)) reportError(err);
      }
    }, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user, busy]);
  useEffect(() => {
    if (page !== 'profile' || selected || !user || !latest) return;
    setRead(latest);
    try {
      localStorage.setItem('seen:' + user.login, latest);
    } catch {}
  }, [page, selected, user, latest]);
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
    setPendingReport(null);
    setCategory(topic);
    setDestination(next);
    navigate(user ? next : 'login');
  }
  function filter(status, category) {
    navigate('all');
    setFilters({ query: '', status, category });
  }
  function visit(id) {
    start('all');
    if (user) open(id);
    else setPendingReport(id);
  }
  function reportError(err) {
    if (err.status === 423) {
      setLocked(true);
      setUser(null);
      setRows([]);
      setError('');
      navigate('home');
      return;
    }
    // Ошибка записи не должна удалять введённый текст и выбранное фото.
    if (err.status >= 500 && !selected && !['new', 'profile'].includes(page)) setFailed(true);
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
      return true;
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
    const { user: profile } = await api(
      credentials ? (credentials.register ? '/register' : '/login') : '/session',
      credentials,
    );
    if (profile) {
      setUser(profile);
      // Диспетчер и исполнитель сразу попадают в свою очередь.
      if (profile.role !== 'resident') navigate('all');
      else navigate(credentials ? destination : 'home');
      await refresh();
      if (credentials && profile.role === 'resident' && pendingReport) open(pendingReport);
      setPendingReport(null);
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
    const expired = () => reportError({ status: 423 });
    window.addEventListener('pgo-locked', expired);
    run(() => login());
    return () => window.removeEventListener('pgo-locked', expired);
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
      if (action === 'delete') {
        setRows((prev) => prev.filter((row) => row.id !== r.id));
        open(null);
        setToast('Обращение № ' + r.id + ' перемещено в корзину');
        return;
      }
      setRows((prev) => [r, ...prev.filter((row) => row.id !== r.id)].sort((a, b) => b.id - a.id));
      if (page === 'new') setPage('mine');
      if (!['rate', 'comment', 'moderate', 'restore'].includes(action)) open(r.id);
      setToast(
        {
          restore: 'Обращение восстановлено',
          rate: 'Оценка сохранена',
          comment: 'Комментарий добавлен',
          moderate: 'Комментарий скрыт',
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
  if (locked)
    return (
      <Gate
        busy={busy}
        error={error}
        unlock={(code) =>
          run(async () => {
            await api('/unlock', { code });
            location.reload();
          })
        }
      />
    );
  const defense = (
    <Defense
      switchRole={(name) =>
        run(async () => {
          await login({ login: name, password: 'surgut-demo' });
          navigate('all');
          setToast('');
        })
      }
      lock={() =>
        run(async () => {
          await api('/lock', {});
          location.reload();
        })
      }
    />
  );
  if (failed)
    return (
      <Failure
        retry={() => {
          setFailed(false);
          run(user ? refresh : () => login());
        }}
      />
    );
  if (page === 'home')
    return (
      <Home
        workspace={user && !resident ? allTitle : null}
        filter={filter}
        defense={defense}
        rows={rows}
        visit={visit}
        error={error}
        user={user}
        start={start}
        busy={busy}
        logout={() => run(logout)}
      />
    );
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
    ...(user.role === 'dispatcher' ? [['admin', 'Управление', 'UserRound']] : []),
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
    if (page === 'admin' && user.role === 'dispatcher') return <Admin {...props} open={open} />;
    if (page === 'profile')
      return (
        <Account
          {...props}
          open={open}
          save={(name) =>
            run(async () => {
              const result = await api('/profile', { name });
              setUser(result.user);
              setToast('Профиль обновлён');
            })
          }
        />
      );
    if (page === 'new') return <NewReport {...props} category={category} />;
    if (page === 'stats') {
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
          <button
            type="button"
            className="home-button"
            aria-label="На главную"
            onClick={() => navigate('home')}
          >
            <Brand />
          </button>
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
            {defense}
            <Theme />
            <button
              className="profile-link"
              title="Личный кабинет"
              aria-label="Личный кабинет"
              onClick={() => {
                navigate('profile');
                run(refresh);
              }}
            >
              <Icon name="UserRound" />
              <span>
                <strong>{user.name}</strong>
                <small>{roles[user.role]}</small>
              </span>
              {latest > read && <i aria-label="Есть уведомления" />}
            </button>
            <button title="Выйти" aria-label="Выйти" onClick={() => run(logout)}>
              <Icon name="LogOut" />
            </button>
          </div>
        </div>
      </header>
      <main>
        {showPage()}
        <Footer />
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
