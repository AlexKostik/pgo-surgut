import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { statuses, categories, roles, late, mine } from '../../shared/model.js';
import { api, standalone } from './api.js';
import { Brand, Icon, Login, ErrorBox, Ticket } from './UI.jsx';
import { CityMap } from './Map.jsx';
import { Detail, NewReport } from './Forms.jsx';
import './style.css';

function Statistics({rows,filter}) {
  const count = key => rows.filter(r=>key==='late'?late(r):r.status===key).length;
  return <section className="stats">
    <h1>Сводка по обращениям</h1>
    <div className="counts">{Object.entries({...statuses,late:'Просрочено'}).map(([id,name])=>
      <button className="card" onClick={()=>filter(id,'')} key={id}><span className="inline"><i className={id}/>{name}</span><b>{count(id)}</b></button>)}</div>
    <div className="card chart"><h2>По категориям</h2><p>Всего работ · {rows.length}</p>
      {Object.entries(categories).map(([id,name])=>{
        const n = rows.filter(r=>r.category===id).length;
        return <button key={id} onClick={()=>filter('',id)}><span>{name}</span>
          <span className="bar"><span style={{width:100*n/(rows.length||1)+'%'}}/></span><b>{n}</b></button>;
      })}
    </div>
    <small>Нажмите на статус или категорию, чтобы увидеть обращения. Просроченные работы входят в свой текущий статус.</small>
  </section>;
}
const empty = {query:'',status:'',category:''};
function App() {
  const [user,setUser]=useState(null);
  const [rows,setRows]=useState([]);
  const [page,setPage]=useState('all');
  const [selected,setSelected]=useState(null);
  const [filters,setFilters]=useState(empty);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const [toast,setToast]=useState('');
  const [mobileMap,setMobileMap]=useState(false);
  const resident = user?.role==='resident';
  const allTitle = resident?'Все обращения':user?.role==='worker'?'Мои задания':'Очередь обращений';
  const filtered = rows.filter(r=>(page!=='mine'||mine(r,user)) &&
    (!filters.status||(filters.status==='late'?late(r):r.status===filters.status)) &&
    (!filters.category||filters.category===r.category) &&
    [r.title,r.address,r.id,r.description].join(' ').toLowerCase().includes(filters.query.trim().toLowerCase().replace(/^№\s*/,'')));
  const current = rows.find(r=>r.id===selected);
  function open(id) {setSelected(id);setError('');window.scrollTo(0,0);}
  function navigate(next) {open(null);setPage(next);setFilters(empty);setMobileMap(false);}
  function reportError(err) {
    if(err.status===401) {setUser(null);setRows([]);navigate('all');}
    setError(err.message==='Failed to fetch'?'Нет связи с сервером. Проверьте подключение.':err.message);
  }
  async function run(task) {
    setBusy(true);setError('');
    try { await task(); } catch(err) { reportError(err); } finally {setBusy(false);}
  }
  async function refresh() {setRows(await api('/reports'));}
  async function login(credentials) {
    const {user:profile}=await api(credentials?'/login':'/session',credentials);
    if(profile) {setUser(profile);navigate('all');await refresh();}
  }
  async function logout() {
    await api('/logout',{});
    setUser(null);setRows([]);setToast('');navigate('all');
  }
  useEffect(()=>{run(()=>login());},[]);
  useEffect(()=>{
    if(!toast) return;
    const t=setTimeout(()=>setToast(''),3200);
    return ()=>clearTimeout(t);
  },[toast]);
  const send = (action,data)=>run(async()=>{
    const r = await api('/reports'+(action==='create'?'':'/'+data.id+'/'+action),data);
    setRows(prev=>[r,...prev.filter(row=>row.id!==r.id)].sort((a,b)=>b.id-a.id));
    if(page==='new')setPage('mine');
    open(r.id);
    setToast(({create:'Обращение зарегистрировано',join:'Вы присоединились',assign:'Исполнитель назначен',
      start:'Задача принята',finish:'Отчёт сохранён',reopen:'Заявка возвращена в работу'})[action]+' · № '+r.id);
  });
  if(!user)return <Login error={error} busy={busy} onLogin={data=>run(()=>login(data))}/>;
  const nav = [['all',allTitle,'List'],...(resident?[['mine','Мои обращения','UserRound']]:[]),['stats','Сводка','ChartNoAxesColumn']];
  const props={user,rows,busy,error,send,back:()=>page==='new'?navigate('all'):open(null)};
  return <>
    <header><div className="header-inner">
      <Brand/>
      <nav>{nav.map(([key,title,icon])=><button key={key} className={page===key?'active':''} onClick={()=>{navigate(key);run(refresh);}}><Icon name={icon}/>{title}</button>)}</nav>
      <div className="account"><div><strong>{user.name}</strong><small>{roles[user.role]}</small></div>
        <button title="Выйти" aria-label="Выйти" onClick={()=>run(logout)}><Icon name="LogOut"/></button></div>
    </div></header>
    <main>
      {current?<Detail {...props} r={current}/>:page==='new'?<NewReport {...props}/>:page==='stats'?
        <><ErrorBox text={error}/><Statistics rows={rows} filter={(status,category)=>{navigate('all');setFilters({query:'',status,category});}}/></>:
        <>
          <div className="toolbar row"><h1>{page==='mine'?'Мои обращения':allTitle} <span>{filtered.length}</span></h1>
            <div className="inline"><button className="square" title="Обновить" aria-label="Обновить" disabled={busy} onClick={()=>run(refresh)}><Icon name="RefreshCw"/></button>
              {resident && <button className="primary" onClick={()=>navigate('new')}><Icon name="Plus"/>Подать обращение</button>}</div>
          </div>
          <ErrorBox text={error}/>
          <div className="mobile-tabs"><button className={!mobileMap?'chosen':''} onClick={()=>setMobileMap(false)}>Список</button>
            <button className={mobileMap?'chosen':''} onClick={()=>setMobileMap(true)}>Карта</button></div>
          <div className={'layout dashboard '+(mobileMap?'mobile-map':'')}>
            <div className="card panel">
              <div className="filters">
                <label className="search"><Icon name="Search"/><input type="search" aria-label="Поиск" placeholder="Адрес, название или номер" value={filters.query} onChange={e=>setFilters({...filters,query:e.target.value})}/></label>
                <select aria-label="Категория" value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})}>
                  <option value="">Все категории</option>{Object.entries(categories).map(([id,c])=><option key={id} value={id}>{c}</option>)}</select>
                <select aria-label="Статус" value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}>
                  <option value="">Все статусы</option>{Object.entries({...statuses,late:'Просрочено'}).map(([id,s])=><option key={id} value={id}>{s}</option>)}</select>
              </div>
              <div className="ticket-list">{filtered.length?filtered.map(r=><Ticket key={r.id} r={r} open={open}/>):<div className="empty">
                <Icon name="Search" size={32}/><h3>Обращений нет</h3>
                {Object.values(filters).some(Boolean)&&<button className="link" onClick={()=>setFilters(empty)}>Сбросить фильтры</button>}</div>}</div>
            </div>
            <CityMap rows={filtered} open={open}/>
          </div>
        </>}
      <footer><span>ПГО · Учебный проект СурГУ</span><span>{standalone?'Автономная демонстрация':'Демонстрационные данные'} · Сургут, UTC+5</span></footer>
    </main>
    {toast && <div className="toast" role="status"><Icon name="CircleCheck"/>{toast}</div>}
  </>;
}
createRoot(document.getElementById('root')).render(<App/>);
