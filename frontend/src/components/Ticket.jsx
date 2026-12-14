import React from 'react';
import { Icon, TypeIcon, Status, Due } from './UI.jsx';
import { categories } from '../../../shared/model.js';
export function Ticket({ r, open }) {
  return (
    <button className="ticket" onClick={() => open(r.id)}>
      <TypeIcon category={r.category} />
      <div className="summary">
        <div className="row">
          <small>
            № {r.id} · {categories[r.category]}
          </small>
          <Status r={r} />
        </div>
        <strong>{r.title}</strong>
        <div className="address">
          <Icon name="MapPin" size={15} />
          {r.address}
        </div>
        <div className="row tiny">
          <span className="inline">
            <Icon name="Users" size={15} />
            {1 + r.participants.length}
          </span>
          <Due r={r} />
        </div>
      </div>
    </button>
  );
}
