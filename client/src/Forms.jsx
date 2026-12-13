import React, {useState} from 'react';
import { accounts, categories, labels, matches, mine, distance, radius, day, late } from '../../shared/model.js';
import { Icon, TypeIcon, Status, Due, Photo, ErrorBox } from './UI.jsx';
import { CityMap } from './Map.jsx';

export function NewReport({rows,user,send,back,error,busy}) {
  const [draft,setDraft] = useState({category:'snow',title:'',description:'',address:'',lat:'',lng:''});
  const update = patch => setDraft(prev=>({...prev,...patch}));
  const choose = p => update({lat:p.lat.toFixed(5),lng:p.lng.toFixed(5)});
  const point = draft.lat && draft.lng ? {category:draft.category, lat:Number(draft.lat),lng:Number(draft.lng)}:null;
  const similar = point ? matches(rows,point):[];
  function example() {
    update({category:'snow',title:'Переход завален снегом',address:'пр. Ленина, 45',
      description:'Сугроб перекрывает выход на пешеходный переход. Просьба расчистить проход.',
      lat:'61.25080',lng:'73.39470'});
  }
  return <div className="editor layout">
    <form className="card fields" onSubmit={e=>{e.preventDefault();send('create',{...draft,...point});}}>
      <div className="row"><button type="button" className="plain" onClick={back}><Icon name="ArrowLeft"/>Назад</button>
        <button type="button" className="link" onClick={example}>Заполнить пример</button></div>
      <h2>Новое обращение</h2>
      <label>Категория<select value={draft.category} onChange={e=>update({category:e.target.value})}>
        {Object.entries(categories).map(([id,c])=><option value={id} key={id}>{c}</option>)}</select></label>
      <label>Название<input required minLength={4} maxLength={90} value={draft.title} placeholder="Например, не горит фонарь" onChange={e=>update({title:e.target.value})}/></label>
      <label>Адрес<input required minLength={4} maxLength={140} value={draft.address} placeholder="Улица и номер дома" onChange={e=>update({address:e.target.value})}/></label>
      <label>Описание<textarea required minLength={10} maxLength={1200} rows={3} value={draft.description} placeholder="Что произошло и где именно?" onChange={e=>update({description:e.target.value})}/></label>
      <Photo onChange={photo=>update({photo})}/>
      <div className="coord">
        <label>Широта<input type="number" step="any" min="61.18" max="61.34" placeholder="На карте" required value={draft.lat} onChange={e=>update({lat:e.target.value})}/></label>
        <label>Долгота<input type="number" step="any" min="73.23" max="73.62" placeholder="На карте" required value={draft.lng} onChange={e=>update({lng:e.target.value})}/></label>
      </div>
      <small>Нажмите на карту или укажите координаты. Адрес вводится отдельно.</small>
      {similar.length>0 && <div className="suggest"><strong>Рядом уже сообщали · до {radius} м</strong>
        {similar.map(r=><div key={r.id} className="candidate"><b>№ {r.id} · {r.title}</b>
          <small>{r.address} · {Math.round(distance(r,point))} м</small><p>{r.description}</p>
          {mine(r,user)?<small>Вы уже участвуете</small>:
            <button type="button" disabled={busy} className="primary" onClick={()=>send('join',{id:r.id})}>Присоединиться</button>}</div>)}
      </div>}
      <ErrorBox text={error}/><button className="primary full" disabled={busy}>{similar.length?'Это другая проблема, создать заявку':'Отправить обращение'}</button>
    </form>
    <div className="location"><CityMap rows={rows.filter(r=>r.status!=='done')} point={point} choose={choose}/></div>
  </div>;
}

function ActionForm({r,user,send,busy}) {
  const [worker,setWorker]=useState('roads');
  const [due,setDue]=useState(day(Date.now()+2*86400000));
  const [note,setNote]=useState('');
  const [photo,setPhoto]=useState(null);
  let action;
  if (user.role==='resident' && !mine(r,user) && r.status!=='done') action='join';
  if (user.role==='dispatcher') action={new:'assign',done:'reopen'}[r.status];
  if (user.role==='worker' && r.worker===user.login) action={assigned:'start',working:'finish'}[r.status];
  if (!action) return null;
  const caption={join:'Присоединиться',assign:'Назначить исполнителя',start:'Взять в работу',finish:'Завершить работу',reopen:'Вернуть в работу'}[action];
  return <form className="actions" onSubmit={e=>{e.preventDefault();send(action,{id:r.id,worker,due,note,photo});}}>
    {action==='join' && <p>Та же проблема? Получайте обновления по этой заявке.</p>}
    {action==='assign' && <label>Исполнитель<select value={worker} onChange={e=>setWorker(e.target.value)}>
      {accounts.filter(u=>u.role==='worker').map(u=><option value={u.login} key={u.login}>{u.name}</option>)}</select></label>}
    {['assign','reopen'].includes(action) && <label>Срок выполнения<input type="date" required min={day()} value={due} onChange={e=>setDue(e.target.value)}/></label>}
    {['finish','reopen'].includes(action) && <label>{action==='finish'?'Что сделано':'Причина возврата'}<textarea rows={3} minLength={5} maxLength={800} required value={note} onChange={e=>setNote(e.target.value)}/></label>}
    {action==='finish' && <Photo required onChange={setPhoto}/>}
    <button className="primary full" disabled={busy || (action==='finish' && !photo)}>{caption}</button>
  </form>;
}

const displayTime = time => new Date(time).toLocaleString('ru-RU',{timeZone:'Asia/Yekaterinburg',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
export function Detail({r,user,send,back,error,busy}) {
  const last = r.events[r.events.length-1];
  return <div className="layout detail">
    <div className="card fields">
      <div className="row"><button className="plain" onClick={back}><Icon name="ArrowLeft"/>К списку</button><Status r={r}/></div>
      <div className="inline"><TypeIcon category={r.category}/><small>№ {r.id} · {categories[r.category]}</small></div>
      <h2>{r.title}</h2><div className="address"><Icon name="MapPin"/>{r.address}</div>
      <small>{r.lat.toFixed(5)}, {r.lng.toFixed(5)}</small>
      <p className="description">{r.description}</p>
      {r.events[0].photo && <img className="evidence" src={r.events[0].photo} alt="Фото проблемы"/>}
      <div className="facts">
        <span className="inline"><Icon name="Users"/>Участники · {1+r.participants.length}</span>
        {user.role==='resident' && mine(r,user) && <span className="ok">Вы участвуете</span>}
        {r.worker && <span className="inline"><Icon name="HardHat"/>{accounts.find(u=>u.login===r.worker)?.name}</span>}
        <Due r={r}/>
      </div>
      {r.status==='done' && <div className="result"><strong>Результат работ</strong><p>{last.note}</p>
        <img className="evidence" src={last.photo} alt="Фото результата"/></div>}
      <ActionForm key={r.id+'-'+r.status} {...{r,user,send,busy}}/><ErrorBox text={error}/>
    </div>
    <section className="card journal"><h2>История обращения</h2>
      <ol>{r.events.slice().reverse().map((e,i)=><li key={i}>
        <small>{displayTime(e.created)}</small><strong>{labels[e.kind]}</strong>
        <p>{e.note}</p>{e.kind==='done' && e!==last && <img className="preview" src={e.photo} alt="Предыдущий результат"/>}
      </li>)}</ol>
    </section>
  </div>;
}
