// Упаковываем результат Vite в один файл. Приложение и стили остаются общими.
import { readFileSync, writeFileSync } from 'node:fs';
const path = (name) => new URL('./dist/' + name, import.meta.url);
function inlineImages(text) {
  return text.replace(
    /(?:\.\/)?assets\/[\w-]+\.svg/g,
    (name) => 'data:image/svg+xml;base64,' + readFileSync(path(name)).toString('base64'),
  );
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
writeFileSync(path('PGO.html'), inlineImages(html));
