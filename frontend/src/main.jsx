import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';

import { Failure } from './components/Portal.jsx';

try {
  document.documentElement.dataset.theme =
    localStorage.getItem('pgo-theme') ||
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
} catch {}

const code = Number(document.documentElement.dataset.error);
createRoot(document.getElementById('root')).render(code ? <Failure code={code} /> : <App />);
