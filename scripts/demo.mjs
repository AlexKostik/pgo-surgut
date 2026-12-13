// Упаковать результат Vite в один файл, который можно открыть двойным щелчком.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const read = file => readFileSync(new URL('../client/dist/' + file, import.meta.url), 'utf8');
const license = readFileSync(new URL('../client/LUCIDE-LICENSE',import.meta.url),'utf8');
let html = read('index.html');
const js = html.match(/<script[^>]+src="\/([^"]+)"[^>]*><\/script>/);
const css = html.match(/<link[^>]+href="\/([^"]+\.css)"[^>]*>/);
if (!js || !css) throw Error('Не найдены ресурсы сборки Vite');
const source = read(js[1]).replaceAll('</script','<\\/script');
html = html.replace(js[0],'').replace(css[0],()=>'<style>'+read(css[1])+'</style>')
  .replace('</body>',()=>'<!-- '+license+' -->\n<script type="module">'+source+'</script></body>');
const out = new URL('../docs/',import.meta.url);
mkdirSync(out,{ recursive:true });
writeFileSync(new URL('demo.html',out),html);
