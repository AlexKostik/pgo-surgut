// Упаковываем результат Vite в один файл. Приложение и стили остаются общими.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const path = (name) => new URL('./dist/' + name, import.meta.url);
// В HTML пути начинаются с assets/, а CSS и JS ссылаются на соседние файлы.
function inlineImages(text) {
  for (const name of readdirSync(path('assets/'))) {
    if (!/\.(svg|jpg)$/.test(name)) continue;
    const type = name.endsWith('.jpg') ? 'jpeg' : 'svg+xml';
    const data = readFileSync(path('assets/' + name)).toString('base64');
    for (const prefix of ['./assets/', 'assets/', './', '']) {
      text = text.replaceAll(prefix + name, 'data:image/' + type + ';base64,' + data);
    }
  }
  return text;
}
let html = readFileSync(path('index.html'), 'utf8');
const script = html.match(/<script defer src="([^"]+)"><\/script>/);
const css = html.match(/<link rel="stylesheet" href="([^"]+)">/);
if (!script || !css) throw Error('Проверьте пути к сборке Vite');
const js = readFileSync(path(script[1]), 'utf8');
const styles = readFileSync(path(css[1]), 'utf8');
html = html.replace(script[0], '').replace(css[0], () => '<style>' + styles + '</style>');
html = html.replace(
  '</body>',
  () => '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script></body>',
);
writeFileSync(path('PGO.html'), inlineImages(html.replace('<html ', '<html data-demo="true" ')));
import { createHash } from 'node:crypto';
const hash = createHash('sha256').update(html).digest('hex').slice(0, 12);
writeFileSync(
  path('sw.js'),
  readFileSync(new URL('./sw.js', import.meta.url), 'utf8').replace('VERSION', hash),
);
