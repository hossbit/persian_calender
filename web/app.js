import * as c from './calendar.js';
import {qrPath} from './qr.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
const now = c.today(), current = c.toPersian(now);
const TABS = ['subscribe', 'calendar', 'convert'];

// ---------------- tabs; the address remembers the tab and month
function showTab(name, focus) {
  for (const tab of TABS) {
    const on = tab === name, button = $('tab-' + tab);
    button.setAttribute('aria-selected', on); button.tabIndex = on ? 0 : -1; document.getElementById(tab).hidden = !on;
    if (on && focus) button.focus();
  }
  if (name === 'calendar') openMonth();
}
const setHash = hash => { if (location.hash !== hash) history.replaceState(null, '', hash); };
for (const tab of TABS) {
  $('tab-' + tab).addEventListener('click', () => { setHash('#' + tab); showTab(tab); });
  $('tab-' + tab).addEventListener('keydown', e => {
    const step = {ArrowLeft: 1, ArrowRight: -1}[e.key]; if (!step) return;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]; setHash('#' + next); showTab(next, true);
  });
}
$('today-line').textContent = `${c.longPersian(now)} — ${c.longGregorian(now)}`;

// ---------------- subscribe
const FEED_NAMES = {
  persian: ['تاریخ کوتاه', '۲۲ مهر'], 'persian-weekday': ['روز هفته و تاریخ', 'چهارشنبه، ۲۲ مهر'], 'persian-full': ['تاریخ کامل', 'چهارشنبه، ۲۲ مهر ۱۴۰۵'],
  'persian-numeric': ['تاریخ عددی', '۱۴۰۵/۰۷/۲۲'], 'persian-numeric-short': ['تاریخ عددی کوتاه', '۰۷/۲۲'],
  holidays: ['تعطیلات', 'تعطیل: جشن نوروز'], 'holidays-current': ['تعطیلات، بدون پیش‌بینی', 'تعطیل: جشن نوروز'],
  occasions: ['تعطیلات و مناسبت‌ها', 'روز بزرگداشت حافظ'], 'occasions-current': ['تعطیلات و مناسبت‌ها، بدون پیش‌بینی', 'روز بزرگداشت حافظ'],
  'non-holidays': ['مناسبت‌های غیرتعطیل', 'روز بزرگداشت حافظ'], 'non-holidays-current': ['مناسبت‌های غیرتعطیل، بدون پیش‌بینی', 'روز بزرگداشت حافظ'],
  fridays: ['جمعه‌ها', 'جمعه'], 'holidays-with-fridays': ['تعطیلات و جمعه‌ها', 'جمعه'],
  'dates-holidays': ['تاریخ کوتاه و تعطیلات', '۱ فروردین + تعطیل: جشن نوروز'], combined: ['تاریخ کوتاه و همهٔ مناسبت‌ها', '۲۰ مهر + روز بزرگداشت حافظ'],
  'combined-current': ['تاریخ کوتاه و همهٔ مناسبت‌ها، بدون پیش‌بینی', '۲۰ مهر + روز بزرگداشت حافظ'],
  'holiday-reminders': ['یادآوری تعطیلات', 'روز قبل: فردا تعطیل'],
};
// Backquoted parts are the words on screen in the program; they stay left to right.
const DEVICES = [
  {id: 'iphone', name: 'آیفون و آیپد', opens: true, help: 'https://support.apple.com/102301',
    steps: ['کد QR را با دوربین آیفون باز کن، یا اگر الان روی آیفون هستی «باز کردن در تقویم» را بزن.', 'اگر باز نشد: لینک را کپی کن و در برنامهٔ Calendar برو به `Calendars → Add Calendar → Add Subscription Calendar`.', 'لینک را وارد کن، `Find` و بعد `Done` (در نسخه‌های قدیمی‌تر `Subscribe`) را بزن.'],
    reminder: 'برای یادآوری، گزینهٔ Remove Alerts را در تنظیمات همان اشتراک خاموش کن؛ وگرنه هشدار پخش نمی‌شود.'},
  {id: 'mac', name: 'مک', opens: true, help: 'https://support.apple.com/guide/calendar/share-calendars-icl32362/mac',
    steps: ['«باز کردن در تقویم» را بزن، یا لینک را کپی کن و برو به `File → New Calendar Subscription`.', '`Subscribe` را بزن و نام و رنگ را انتخاب کن.', '`Auto-refresh` را روی هر روز بگذار. برای دیدن روی آیفون، `Location` را iCloud انتخاب کن.'],
    reminder: 'برای یادآوری، تیک Remove: Alerts را در پنجرهٔ اشتراک بردار.'},
  {id: 'android', name: 'اندروید و Google Calendar', help: 'https://support.google.com/calendar/answer/37100',
    steps: ['لینک را کپی کن.', 'در مرورگر کامپیوتر، با همان حساب گوشی، `calendar.google.com` را باز کن. در برنامهٔ گوشی این کار ممکن نیست.', 'برو به `Other calendars → + → From URL`، لینک را وارد کن و `Add calendar` را بزن.', 'در برنامهٔ گوشی، تیک تقویم تازه را در منو روشن کن.'],
    note: 'بدون Google، برنامهٔ ICSx⁵ همین لینک را روی اندروید اضافه می‌کند.', reminder: 'Google Calendar ممکن است هشدار داخل لینک را نادیده بگیرد؛ رویداد «فردا تعطیل» همچنان دیده می‌شود.'},
  {id: 'outlook', name: 'Outlook و ویندوز', help: 'https://support.microsoft.com/en-us/outlook/import-or-subscribe-to-a-calendar-in-outlook-com-or-outlook-on-the-web',
    steps: ['لینک را کپی کن.', 'در Outlook برو به `Calendar → Add calendar → Subscribe from web`.', 'لینک را وارد و ذخیره کن. `Upload from file` را انتخاب نکن؛ به‌روز نمی‌شود.'],
    reminder: 'Outlook ممکن است هشدار داخل لینک را نادیده بگیرد؛ رویداد «فردا تعطیل» همچنان دیده می‌شود.'},
  {id: 'thunderbird', name: 'Thunderbird', help: 'https://support.mozilla.org/en-US/kb/creating-new-calendars',
    steps: ['لینک را کپی کن.', 'برو به `File → New → Calendar → On the Network`.', 'لینک را در `Location` بگذار، گزینهٔ بدون گذرواژه را روشن کن، `Find Calendars` و بعد `Subscribe` را بزن.']},
  {id: 'evolution', name: 'Evolution در لینوکس', help: 'https://help.gnome.org/evolution/calendar-webdav.html',
    steps: ['لینک را کپی کن.', 'برو به `File → New → Calendar → On the Web`.', 'نام و لینک را وارد و ذخیره کن. نام کاربری لازم نیست.']},
];
const agent = navigator.userAgent;
const guess = /iPhone|iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1) ? 'iphone' : /Android/.test(agent) ? 'android' : /Macintosh/.test(agent) ? 'mac' : /Windows/.test(agent) ? 'outlook' : 'thunderbird';
$('device').append(...DEVICES.map(d => new Option(d.name, d.id, d.id === guess, d.id === guess)));
$('date-options').append(...c.DATE_STYLES.map((s, i) => el('label', {}, el('input', {type: 'radio', name: 'date', value: s.id, checked: i === 0}), el('span', {}, s.sample, el('small', {textContent: s.name})))));

function qrImage(text) {
  const {size, d} = qrPath(text), ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
  for (const [k, v] of Object.entries({class: 'qr', viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': 'کد QR لینک', 'shape-rendering': 'crispEdges'})) svg.setAttribute(k, v);
  path.setAttribute('d', d); path.setAttribute('fill', '#000'); svg.append(path); return svg;
}
async function copy(button, field) {
  let done = false;
  try { await navigator.clipboard.writeText(field.value); done = true; } catch { field.select(); try { done = document.execCommand('copy'); } catch { /* the address stays selected */ } }
  button.textContent = done ? 'کپی شد' : 'لینک را دستی کپی کن';
  setTimeout(() => { button.textContent = 'کپی لینک'; }, 2000);
}
function linkCard(id, device) {
  const [name, sample] = FEED_NAMES[id], address = c.FEEDS + id + '.ics', webcal = address.replace('https:', 'webcal:');
  const field = el('input', {className: 'address', value: address, readOnly: true}); field.setAttribute('aria-label', 'لینک ' + name);
  field.addEventListener('focus', () => field.select());
  const button = el('button', {type: 'button', className: 'main', textContent: 'کپی لینک'}); button.addEventListener('click', () => copy(button, field));
  const actions = el('div', {className: 'actions'}, button);
  if (device.opens) actions.append(el('a', {className: 'button', href: webcal, textContent: 'باز کردن در تقویم'}));
  return el('div', {className: 'card link'}, el('div', {}, el('h3', {textContent: name}), el('p', {className: 'hint', textContent: sample}), field, actions), qrImage(device.opens ? webcal : address));
}
function updateLinks() {
  const form = new FormData($('wizard')), has = name => form.has(name), date = form.get('date'), events = form.get('events');
  const device = DEVICES.find(d => d.id === $('device').value);
  $('forecast-row').hidden = events === 'none'; $('separate-row').hidden = date !== 'short' || events === 'none' || events === 'non-holidays';
  const feeds = c.chooseFeeds({date, events, fridays: has('fridays'), forecasts: has('forecasts'), separate: has('separate'), reminder: has('reminder')});
  $('links-title').textContent = !feeds.length ? 'دست‌کم یک مورد را انتخاب کن' : feeds.length === 1 ? 'لینک تو' : `${c.fa(feeds.length)} لینک؛ هرکدام را جدا اضافه کن`;
  $('links').replaceChildren(...feeds.map(f => linkCard(f, device))); $('steps-card').hidden = !feeds.length;
  $('steps').replaceChildren(...device.steps.map(s => el('li', {}, ...s.split('`').map((part, i) => i % 2 ? el('bdi', {dir: 'ltr', textContent: part}) : part))));
  $('device-note').textContent = [device.note, has('reminder') && device.reminder].filter(Boolean).join(' '); $('device-help').href = device.help;
}
$('wizard').addEventListener('change', updateLinks); $('wizard').addEventListener('submit', e => e.preventDefault()); $('device').addEventListener('change', updateLinks);
updateLinks();

// ---------------- occasions
// GitHub Pages may not rebuild after the daily automatic commit, so the newest data comes straight
// from the repository; the copy beside this page is the fallback.
const years = new Map(), firstData = current.y - 10, lastData = current.y + 10;
async function fetchRows(url) {
  const response = await fetch(url, {signal: AbortSignal.timeout(6000)}); if (!response.ok) throw new Error(String(response.status));
  const rows = await response.json(); if (!Array.isArray(rows) || !rows.length) throw new Error('empty'); return rows;
}
function loadYear(y) {
  if (!years.has(y)) {
    const file = `data/occasions/${y}.json`, sources = [new URL('../' + file, c.FEEDS + 'x').href, new URL('../' + file, import.meta.url).href];
    if (['localhost', '127.0.0.1'].includes(location.hostname)) sources.reverse();
    const loading = fetchRows(sources[0]).catch(() => fetchRows(sources[1])).then(c.indexYear);
    years.set(y, loading); loading.catch(() => years.delete(y));   // so a later visit tries again
  }
  return years.get(y);
}

// ---------------- calendar
let view = {y: current.y, m: current.m}, selected = now, monthEvents = new Map();
const isHoliday = date => (monthEvents.get(c.key(c.toPersian(date))) ?? []).some(e => e.holiday);
$('weekdays').append(...c.WEEKDAYS.map(d => el('th', {scope: 'col', textContent: d})));
$('month').append(...c.MONTHS.map((m, i) => new Option(m, i + 1)));
for (let y = firstData; y <= lastData; y++) $('year').append(new Option(c.fa(y), y));

function drawMonth() {
  $('month').value = view.m; $('year').value = view.y;
  $('previous').disabled = view.y === firstData && view.m === 1; $('next').disabled = view.y === lastData && view.m === 12;
  const cells = c.monthGrid(view.y, view.m), dates = cells.filter(Boolean), last = dates.at(-1);
  $('gregorian-span').textContent = `${c.longGregorian(dates[0])} تا ${c.longGregorian(last)}`;
  const shown = dates.some(d => +d === +selected) ? selected : dates[0], rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(el('tr', {}, ...cells.slice(i, i + 7).map(date => {
    if (!date) return el('td');
    const events = monthEvents.get(c.key(c.toPersian(date))) ?? [], holiday = isHoliday(date);
    const button = el('button', {type: 'button', className: 'day', tabIndex: +date === +shown ? 0 : -1}, el('b', {textContent: c.fa(c.toPersian(date).d)}), el('small', {textContent: c.fa(date.getUTCDate())}));
    button.classList.toggle('off', holiday || c.weekday(date) === 6); button.classList.toggle('holiday', holiday);
    button.classList.toggle('dot', events.length > 0); button.classList.toggle('today', +date === +now);
    button.dataset.time = +date; button.setAttribute('aria-pressed', +date === +selected);
    if (+date === +now) button.setAttribute('aria-current', 'date');
    button.setAttribute('aria-label', [c.longPersian(date), holiday && 'تعطیل', ...events.map(e => e.title)].filter(Boolean).join('، '));
    return el('td', {}, button);
  })));
  $('days').replaceChildren(...rows); drawDay(); if (!$('search').value.trim()) drawList();
}
function drawDay() {
  const events = monthEvents.get(c.key(c.toPersian(selected))) ?? [], inView = c.toPersian(selected).y === view.y && c.toPersian(selected).m === view.m;
  $('day').hidden = !inView; if (!inView) return;
  $('day').replaceChildren(el('h3', {textContent: c.longPersian(selected)}), el('p', {className: 'hint', textContent: `${c.longGregorian(selected)} — ${c.distance(selected, now)}`}),
    events.length ? el('ul', {}, ...events.map(e => el('li', {className: e.holiday ? 'is-holiday' : '', textContent: (e.holiday ? 'تعطیل: ' : '') + e.title}))) : el('p', {textContent: 'مناسبتی ثبت نشده است.'}));
}
function eventRow(date, title, holiday, withYear) {
  const {y, m, d} = c.parseKey(date), button = el('button', {type: 'button'}, el('span', {textContent: `${c.fa(d)} ${c.MONTHS[m - 1]}${withYear ? ' ' + c.fa(y) : ''}`}),
    el('span', {className: holiday ? 'is-holiday' : '', textContent: (withYear && y > current.y ? 'پیش‌بینی: ' : '') + (holiday ? 'تعطیل: ' : '') + title}));
  button.addEventListener('click', () => select(c.fromPersian(y, m, d))); return el('li', {}, button);
}
function drawList() {
  const prefix = c.key({...view, d: 1}).slice(0, 8), rows = [...monthEvents].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => a < b ? -1 : 1);
  $('list-title').textContent = `${c.MONTHS[view.m - 1]} ${c.fa(view.y)}`;
  $('list').replaceChildren(...rows.flatMap(([date, events]) => events.map(e => eventRow(date, e.title, e.holiday))));
}
async function openMonth(focus) {
  const wanted = `${view.y}-${view.m}`, stillWanted = () => wanted === `${view.y}-${view.m}`;
  setHash(`#calendar/${view.y}-${String(view.m).padStart(2, '0')}`);
  const say = text => { $('month-notice').textContent = text; $('month-notice').hidden = !text; };
  monthEvents = new Map(); drawMonth(); say('');
  try { const events = await loadYear(view.y); if (!stillWanted()) return; monthEvents = events; say(view.y > current.y ? 'مناسبت‌های این سال پیش‌بینی‌اند و ممکن است تغییر کنند.' : ''); }
  catch { if (!stillWanted()) return; say('مناسبت‌های این سال دریافت نشد. تاریخ‌ها درست‌اند.'); }
  const active = focus || document.activeElement?.classList.contains('day'); drawMonth(); if (active) focusDay();
}
const focusDay = () => $('days').querySelector('[tabindex="0"]')?.focus();
function select(date, focus) {
  const p = c.toPersian(date); if (p.y < firstData || p.y > lastData) return;
  selected = date;
  if (p.y !== view.y || p.m !== view.m) { view = {y: p.y, m: p.m}; openMonth(focus); } else { drawMonth(); if (focus) focusDay(); }
}
function move(step) { const n = view.y * 12 + view.m - 1 + step; view = {y: Math.floor(n / 12), m: n % 12 + 1}; openMonth(); }
$('previous').addEventListener('click', () => move(-1)); $('next').addEventListener('click', () => move(1));
$('month').addEventListener('change', () => { view.m = +$('month').value; openMonth(); }); $('year').addEventListener('change', () => { view.y = +$('year').value; openMonth(); });
$('go-today').addEventListener('click', () => select(now));
$('days').addEventListener('click', e => { const button = e.target.closest('.day'); if (button) select(new Date(+button.dataset.time), true); });
$('days').addEventListener('keydown', e => {
  const step = {ArrowLeft: 1, ArrowRight: -1, ArrowDown: 7, ArrowUp: -7}[e.key], button = e.target.closest('.day'); if (!step || !button) return;
  e.preventDefault(); select(new Date(+button.dataset.time + step * c.DAY), true);
});

let searching = 0;
$('search').addEventListener('input', async () => {
  const query = $('search').value, turn = ++searching; if (!query.trim()) return drawList();
  if (c.fold(query).length < 2) { $('list-title').textContent = 'دست‌کم دو حرف بنویس'; $('list').replaceChildren(); return; }
  $('list-title').textContent = 'در حال جست‌وجو…';
  const all = [], loaded = await Promise.allSettled(Array.from({length: lastData - firstData + 1}, (_, i) => loadYear(firstData + i))); if (turn !== searching) return;
  for (const year of loaded) if (year.status === 'fulfilled') all.push(...year.value);
  const {results, total} = c.search(all, query, now), missing = loaded.filter(y => y.status === 'rejected').length;
  $('list-title').textContent = (total ? `${c.fa(total)} نتیجه${total > results.length ? `؛ ${c.fa(results.length)} تای نزدیک‌تر` : ''}` : 'چیزی پیدا نشد') + (missing ? ` (${c.fa(missing)} سال دریافت نشد)` : '');
  $('list').replaceChildren(...results.map(r => eventRow(r.date, r.title, r.holiday, true)));
});

// ---------------- convert
$('pm').append(...c.MONTHS.map((m, i) => new Option(m, i + 1))); $('gm').append(...c.GREGORIAN_MONTHS.map((m, i) => new Option(m, i + 1)));
const number = id => { const text = c.latin($(id).value.trim()); return /^\d+$/.test(text) ? Number(text) : NaN; };
function result(target, date, title, other, problem) {
  if (!date) return $(target).replaceChildren(el('p', {className: 'error', textContent: problem}));
  $(target).replaceChildren(el('b', {textContent: title(date)}), el('span', {dir: 'ltr', textContent: other(date)}), el('p', {className: 'hint', textContent: `${c.WEEKDAYS[c.weekday(date)]} — ${c.distance(date, now)}`}));
}
const convertPersian = () => result('persian-result', c.fromPersian(number('py'), +$('pm').value, number('pd')), c.longGregorian, c.isoDate, 'این تاریخ در تقویم شمسی نیست. سال باید بین ۱۲۰۰ و ۱۵۰۰ باشد.');
const convertGregorian = () => result('gregorian-result', c.fromGregorian(number('gy'), +$('gm').value, number('gd')), c.longPersian, d => c.key(c.toPersian(d)).replaceAll('-', '/'), 'این تاریخ در تقویم میلادی نیست. سال باید بین ۱۸۲۲ و ۲۱۲۱ باشد.');
function convertToday() {
  $('pd').value = c.fa(current.d); $('pm').value = current.m; $('py').value = c.fa(current.y);
  $('gd').value = c.fa(now.getUTCDate()); $('gm').value = now.getUTCMonth() + 1; $('gy').value = c.fa(now.getUTCFullYear());
  convertPersian(); convertGregorian();
}
for (const [form, run] of [['from-persian', convertPersian], ['from-gregorian', convertGregorian]]) { $(form).addEventListener('input', run); $(form).addEventListener('submit', e => e.preventDefault()); }
$('convert-today').addEventListener('click', convertToday); convertToday();

// ---------------- start
function route() {
  const [tab, month] = location.hash.slice(1).split('/'), at = month?.match(/^(\d{4})-(\d\d)$/);
  if (at && +at[1] >= firstData && +at[1] <= lastData && +at[2] >= 1 && +at[2] <= 12) view = {y: +at[1], m: +at[2]};
  showTab(TABS.includes(tab) ? tab : 'subscribe');
}
addEventListener('hashchange', route); route();
