import React from 'react';
import mark from '../images/mark.svg';
import { icons } from './icons.js';
import { statuses, late } from '../../../shared/model.js';

export function Icon({ name, size = 18 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name].map(([tag, props], i) => React.createElement(tag, { ...props, key: i }))}
    </svg>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <img className="logo" src={mark} alt="" width="42" height="42" />
      ПГО<b>Сургут</b>
    </div>
  );
}
export function Status({ r }) {
  return (
    <span className={'status ' + r.status}>
      <i />
      {statuses[r.status]}
    </span>
  );
}
export function TypeIcon({ category }) {
  const name = {
    snow: 'Snowflake',
    light: 'Lightbulb',
    roads: 'Construction',
    waste: 'Trash2',
    yard: 'Trees',
    other: 'MessageSquareText',
  }[category];
  return (
    <span className={'type-icon ' + category}>
      <Icon name={name} size={22} />
    </span>
  );
}
export function Due({ r }) {
  return r.due && r.status !== 'done' ? (
    <span className={late(r) ? 'late' : 'muted'}>
      {late(r) ? 'Просрочено · ' : 'До '}
      {r.due.split('-').reverse().join('.')}
    </span>
  ) : null;
}
export function ErrorBox({ text }) {
  return text ? (
    <div className="error" role="alert">
      <Icon name="TriangleAlert" />
      {text}
    </div>
  ) : null;
}
