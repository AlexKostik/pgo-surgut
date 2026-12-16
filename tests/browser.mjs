import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openStore } from '../backend/db/store.js';
import { createApp } from '../backend/app.js';

const dir = 'docs/screenshots';
mkdirSync(dir, { recursive: true });
const store = await openStore({ url: process.env.TEST_DATABASE_URL, file: ':memory:' });
const server = createApp(store).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
const issues = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, locale: 'ru-RU' });
  page.setDefaultTimeout(7500);
  page.on('pageerror', (err) => issues.push(err.message));
  // Проверка интерфейса не зависит от ответов сервера тайлов.
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort());
  const button = (name) => page.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();
  const shot = async (name) => {
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      true,
      'Выход за край экрана: ' + name,
    );
    await page.screenshot({
      path: dir + '/' + name + '.png',
      fullPage: true,
      animations: 'disabled',
    });
  };
  const login = async (name) => {
    if (await page.locator('.home').isVisible()) await click('Войти');
    await page.getByRole('button', { name: new RegExp(name) }).click();
    await click('Войти');
    await button('Выйти').waitFor();
  };
  const logout = async () => {
    await click('Выйти');
    await page.locator('.home').waitFor();
  };
  const title = 'Переход завален снегом';
  const open = () => page.locator('.ticket').filter({ hasText: title }).first().click();
  const checkStaffHome = async (workspace) => {
    await click('На главную');
    const home = page.locator('.home');
    await home.waitFor();
    await button('Выйти').waitFor();
    assert.equal(await button('Подать обращение').count(), 0);
    await home.getByRole('button', { name: workspace, exact: true }).click();
    await page.getByRole('heading', { name: new RegExp(workspace) }).waitFor();
  };
  const checkTrash = async () => {
    await logout();
    await login('Ольга Соколова');
    await open();
    page.once('dialog', (dialog) => dialog.dismiss());
    await click('Удалить обращение');
    await button('Удалить обращение').waitFor();
    page.once('dialog', (dialog) => dialog.accept());
    await click('Удалить обращение');
    await page.locator('.ticket').first().waitFor();
    assert.equal(await page.locator('.ticket').filter({ hasText: title }).count(), 0);
    await click('Управление');
    await page.locator('.trash summary').click();
    await page.locator('.trash').getByText(title, { exact: false }).waitFor();
    await click('Восстановить');
    await page.getByText('Удалённых обращений нет.').waitFor();
    await click('Очередь обращений');
    await open();
    await page.locator('.status.done').waitFor();
    await page.locator('img[alt="Фото результата"]').waitFor();
  };
  const form = async () => {
    await click('Подать обращение');
    await click('Заполнить пример');
  };
  await page.goto(pathToFileURL(resolve('docs/design/index.html')).href);
  await page.locator('#map .go').click();
  await page.locator('#create.active .pin').first().waitFor();
  await page.goto(base);
  await button('Войти').waitFor();
  await page.locator('.home').waitFor();
  assert.ok(await page.locator('link[rel="icon"]').getAttribute('href'));
  await page.locator('.numbers').waitFor();
  await page
    .locator('.comparison img')
    .first()
    .evaluate((img) => img.decode());
  await shot('00-home');
  await page.screenshot({ path: dir + '/cover.png', animations: 'disabled' });
  await click('Тёмная тема');
  await page.reload();
  await button('Светлая тема').waitFor();
  await page.locator('.numbers').waitFor();
  await shot('10-dark');
  await click('Светлая тема');
  await page.locator('#faq summary').first().click();
  assert.equal(await page.locator('#faq details[open]').count(), 1);
  await page.locator('#faq summary').first().click();
  await page.getByRole('slider').press('ArrowRight');
  assert.equal(await page.getByRole('slider').inputValue(), '51');
  const response = await page.goto(base + '/missing/page');
  assert.equal(response.status(), 404);
  await page.getByText('Страница не найдена').waitFor();
  await page.getByRole('link', { name: 'На главную' }).click();
  await page.route('**/api/login', (route) => route.fulfill({ status: 500, json: {} }));
  await click('Войти');
  await click('Войти');
  await page.getByText('Сервер временно недоступен').waitFor();
  await page.unroute('**/api/login');
  await page.getByRole('link', { name: 'На главную' }).click();
  await page.locator('.feed button').first().click();
  await login('Анна Орлова');
  await page.locator('.detail').waitFor();
  await logout();
  await page.locator('.numbers').waitFor();
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'Главная шире экрана ' + width,
    );
    if (width === 390) await shot('00-home-mobile');
  }
  await page.setViewportSize({ width: 1440, height: 950 });
  await click('Дороги');
  await shot('01-sign-in');
  await login('Анна Орлова');
  assert.equal(await page.locator('.editor select').first().inputValue(), 'roads');
  await click('На главную');
  for (const width of [921, 1024, 320]) {
    await page.setViewportSize({ width, height: 780 });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'Главная после входа, ширина ' + width,
    );
  }
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    'Главная после входа',
  );
  await click('Карта обращений');
  await page.locator('.map-box').waitFor();
  await logout();
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.locator('.home').waitFor();
  console.log('Главная: категория сохранилась после входа, карта открывается');
  // Если API Яндекса недоступен, метки и карточки должны продолжать работать.
  process.env.YANDEX_MAPS_KEY = 'test-only';
  await page.route('https://api-maps.yandex.ru/**', (route) => route.abort());
  await login('Анна Орлова');
  await page.locator('.ol-viewport .map-label').first().click();
  assert.match(
    await page.locator('a.map-link').getAttribute('href'),
    /^https:\/\/yandex\.ru\/maps\/.*pt=73\..*,61\./,
  );
  await click('К списку');
  delete process.env.YANDEX_MAPS_KEY;
  await page.locator('.ol-viewport').waitFor();
  await page.locator('.ticket').first().waitFor();
  if (await button('Схема').isVisible()) await click('Схема');
  await shot('02-map');
  const firstTicket = page.locator('.ticket').first();
  await firstTicket.hover();
  await page.locator('.pin.highlighted').waitFor();
  await click('Новая');
  assert.equal(await page.getByLabel('Статус', { exact: true }).inputValue(), 'new');
  assert.equal(await page.locator('.ticket').count(), await page.locator('.pin.new').count());
  await click('Сбросить фильтры');
  await page.locator('.pin.working').first().waitFor();
  await form();
  await click('Отправить обращение');
  await page.getByText('Вы участвуете').waitFor();
  await logout();
  await login('Михаил Белов');
  await form();
  await button('Присоединиться').waitFor();
  if (await button('Схема').isVisible()) await click('Схема');
  await shot('03-similar');
  await click('Присоединиться');
  await page.getByText('Участники · 2').waitFor();
  await logout();
  await login('Ольга Соколова');
  await checkStaffHome('Очередь обращений');
  await open();
  await shot('04-dispatch');
  await click('Назначить исполнителя');
  await page.locator('.status.assigned').waitFor();
  await logout();
  await login('Дорожная бригада');
  await checkStaffHome('Мои задания');
  await open();
  await click('Взять в работу');
  await page.getByLabel('Что сделано').fill('Сугроб убран, выход на переход свободен.');
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: png });
  await click('Завершить работу');
  await page.locator('.status.done').waitFor();
  await logout();
  for (const name of ['Анна Орлова', 'Михаил Белов']) {
    await login(name);
    await click('Мои обращения');
    await open();
    await page.locator('.result').getByText('Сугроб убран, выход на переход свободен.').waitFor();
    assert.equal(await page.locator('.journal li').count(), 5);
    await click('5 ★');
    await button('5 ★').waitFor({ state: 'detached' });
    if (name === 'Анна Орлова') {
      await page.getByLabel('Комментарий', { exact: true }).fill('Переход теперь свободен.');
      await click('Отправить комментарий');
      await page.getByText('Переход теперь свободен.', { exact: true }).waitFor();
    }
    await page.getByText('Переход теперь свободен.', { exact: true }).waitFor();
    assert.ok(
      await page.locator('img[alt="Фото результата"]').evaluate((img) => img.naturalWidth > 0),
    );
    await logout();
  }
  await click('Войти');
  await click('Регистрация');
  await page.getByLabel('Имя', { exact: true }).fill('Иван');
  await page.getByLabel('Логин', { exact: true }).fill('ivan_test');
  await page.getByLabel('Пароль', { exact: true }).fill('pass-test1');
  await click('Создать аккаунт');
  await click('Личный кабинет');
  await page.getByLabel('Имя в профиле').fill('Иван Петров');
  await click('Сохранить имя');
  await page.getByText('Профиль обновлён').waitFor();
  await logout();
  await click('Войти');
  await click('Мой вход');
  await page.getByLabel('Логин', { exact: true }).fill('ivan_test');
  await page.getByLabel('Пароль', { exact: true }).fill('pass-test1');
  await click('Войти');
  await page.locator('.profile-link').getByText('Иван Петров').waitFor();
  await logout();
  await login('Анна Орлова');
  await click('Личный кабинет');
  await page
    .locator('button.line-item')
    .filter({ hasText: 'Выполнена · ' + title })
    .first()
    .waitFor();
  await shot('07-profile');
  await click('Тёмная тема');
  await shot('11-profile-dark');
  await click('Светлая тема');
  await logout();
  await page.locator('.feed').last().locator('button').first().waitFor();
  await page.locator('.feeds').screenshot({ path: dir + '/activity.png' });
  await login('Ольга Соколова');
  await click('Управление');
  const search = page.getByLabel('Поиск пользователей');
  await search.fill('ivan_test');
  await page.getByText('Иван Петров', { exact: true }).waitFor();
  await search.fill('');
  await button('Скрыть комментарий').waitFor();
  await shot('08-admin');
  await click('Тёмная тема');
  await shot('12-admin-dark');
  await click('Светлая тема');
  await page.setViewportSize({ width: 360, height: 800 });
  await shot('09-admin-mobile');
  page.once('dialog', (dialog) => dialog.accept());
  await click('Скрыть комментарий');
  await page.getByText('Нет открытых комментариев.').waitFor();
  await logout();
  await page.setViewportSize({ width: 1440, height: 950 });
  await login('Анна Орлова');
  await click('Схема');
  await page.locator('.pin').first().waitFor();
  assert.equal(await page.locator('.pin.done').count(), 0);
  await page.getByLabel('Статус', { exact: true }).selectOption('done');
  await page.locator('.ticket').filter({ hasText: title }).first().waitFor();
  assert.equal(await page.locator('.pin').count(), 0);
  await open();
  assert.equal(await button('Удалить обращение').count(), 0);
  await checkTrash();
  await logout();
  console.log('HTTP: обе учётные записи видят отчёт и фото; БД ' + store.dialect);
  await page.setViewportSize({ width: 390, height: 844 });
  await login('Михаил Белов');
  await page.locator('.ticket').first().waitFor();
  await shot('05-mobile');
  await click('Карта');
  await page.locator('.map-box').waitFor();
  await click('Схема');
  await shot('05-mobile-map');
  for (const pin of await page.locator('.pin').all()) await pin.click({ trial: true });

  await click('Сводка');
  await shot('06-summary');
  // Проверяем обмен координатами с имитацией API без реального ключа.
  process.env.YANDEX_MAPS_KEY = 'test-only';
  await page.route('https://api-maps.yandex.ru/**', (route) =>
    route.fulfill({
      path: resolve('tests/yandex-stub.js'),
      contentType: 'text/javascript',
    }),
  );
  await click('Все обращения');
  await click('Подать обращение');
  const map = page.locator('.tiles.yandex');
  await map.locator('button').first().waitFor();
  await map.click({ position: { x: 12, y: 115 } });
  assert.equal(await page.getByLabel('Широта').inputValue(), '61.25080');
  assert.equal(await page.getByLabel('Долгота').inputValue(), '73.39470');
  assert.equal(
    await page.locator('input[placeholder="Улица и номер дома"]').inputValue(),
    'Сургут, проспект Ленина, 45',
  );
  await click('Назад');
  await click('Карта');
  await map.locator('button').first().click();
  await page.locator('.map-link').waitFor();
  console.log('Яндекс Карты: проверены метки и координаты с тестовой заменой API');
  await page.goto(pathToFileURL(resolve('frontend/dist/index.html')).href);
  await page.locator('.home').waitFor();
  await click('Войти');
  await page.locator('.login').waitFor();
  assert.ok(
    await page.evaluate(
      () => document.querySelector('link[rel="stylesheet"][href$=".css"]')?.sheet,
    ),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(
    await page.locator('.login').evaluate((el) => getComputedStyle(el).animationName),
    'none',
  );
  await login('Анна Орлова');
  await form();
  await click('Отправить обращение');
  await page.getByText('Вы участвуете').waitFor();
  await logout();
  await login('Михаил Белов');
  await form();
  await click('Присоединиться');
  await page.getByText('Участники · 2').waitFor();
  console.log('Автономный HTML: подача и присоединение прошли');
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(resolve('frontend/dist/PGO.html')).href);
  await page.locator('.home').waitFor();
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .locator('.comparison img')
    .first()
    .evaluate((img) => img.decode());
  await page
    .locator('.logo')
    .first()
    .evaluate((img) => img.decode());
  assert.ok(
    await page.evaluate(() =>
      getComputedStyle(document.querySelector('.panorama'), '::after').backgroundImage.includes(
        'data:image/',
      ),
    ),
  );
  await click('Начать показ заново');
  await login('Анна Орлова');
  await page.locator('.ticket').first().waitFor();
  assert.equal(
    await page.evaluate(
      () =>
        performance.getEntriesByType('resource').filter((r) => !r.name.startsWith('data:')).length,
    ),
    0,
  );
  await form();
  await page.locator('input[type=file]').setInputFiles('docs/screenshots/02-map.png');
  await page.locator('.preview').waitFor();
  await click('Отправить обращение');
  await page.getByText('Вы участвуете').waitFor();
  await logout();
  await login('Михаил Белов');
  await form();
  await click('Присоединиться');
  await logout();
  await login('Ольга Соколова');
  await open();
  await click('Назначить исполнителя');
  await page.locator('.status.assigned').waitFor();
  await logout();
  await login('Дорожная бригада');
  await open();
  await click('Взять в работу');
  await page.getByLabel('Что сделано').fill('Проход свободен.');
  await page.locator('input[type=file]').setInputFiles('docs/screenshots/02-map.png');
  await click('Завершить работу');
  await page.locator('.status.done').waitFor();
  await logout();
  await login('Михаил Белов');
  await click('Мои обращения');
  await open();
  await page.locator('.result').getByText('Проход свободен.').waitFor();
  await page.getByText('Сравнить до и после').click();
  await page.getByRole('slider').press('Home');
  assert.equal(await page.getByRole('slider').inputValue(), '0');
  await click('5 ★');
  await page.getByText('5 из 5', { exact: false }).first().waitFor();
  await checkTrash();
  console.log('PGO.html без сети: от подачи до оценки');
  assert.deepEqual(issues, []);
} catch (error) {
  console.error(issues, error);
  const page = browser.contexts()[0]?.pages()[0];
  if (page) console.error((await page.locator('body').innerText()).slice(0, 1200));
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
  await store.close();
}
