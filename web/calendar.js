// Everything the page works out without touching the document; tested by scripts/test-web.mjs.
export const DAY = 86400000;
export const FIRST_YEAR = 1200, LAST_YEAR = 1500;   // converter range
export const MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
export const GREGORIAN_MONTHS = ['ژانویه','فوریه','مارس','آوریل','مه','ژوئن','ژوئیه','اوت','سپتامبر','اکتبر','نوامبر','دسامبر'];
export const WEEKDAYS = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
export const FEEDS = 'https://raw.githubusercontent.com/hossbit/persian_calender/main/feeds/';

const persian = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', {timeZone:'UTC', year:'numeric', month:'numeric', day:'numeric'});
export const fa = value => String(value).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
export const latin = text => String(text).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const two = n => String(n).padStart(2, '0');

// Dates are UTC midnights throughout, so a time zone or clock change can never shift a day.
export function toPersian(date) {
  const parts = Object.fromEntries(persian.formatToParts(date).map(p => [p.type, p.value]));
  return {y: parseInt(parts.year), m: Number(parts.month), d: Number(parts.day)};
}
export function fromPersian(y, m, d) {
  if (![y, m, d].every(Number.isInteger) || y < FIRST_YEAR || y > LAST_YEAR || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const guess = Date.UTC(y + 621, 2, 21) + ((m - 1) * 31 - Math.max(0, m - 7) + d - 1) * DAY;
  for (const shift of [0, -1, 1, -2, 2]) {
    const date = new Date(guess + shift * DAY), p = toPersian(date);
    if (p.y === y && p.m === m && p.d === d) return date;
  }
  return null;   // such as 30 Esfand in a common year
}
export const monthLength = (y, m) => m < 7 ? 31 : m < 12 ? 30 : fromPersian(y, 12, 30) ? 30 : 29;
export function fromGregorian(y, m, d) {
  const date = new Date(Date.UTC(y, m - 1, d));
  return y >= 1822 && y <= 2121 && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date : null;
}
export const weekday = date => (date.getUTCDay() + 1) % 7;   // 0 is Saturday
export const key = ({y, m, d}) => `${y}-${two(m)}-${two(d)}`;
export const parseKey = text => { const [y, m, d] = text.split('-').map(Number); return {y, m, d}; };
export const longPersian = date => { const p = toPersian(date); return `${WEEKDAYS[weekday(date)]}، ${fa(p.d)} ${MONTHS[p.m - 1]} ${fa(p.y)}`; };
export const longGregorian = date => `${fa(date.getUTCDate())} ${GREGORIAN_MONTHS[date.getUTCMonth()]} ${fa(date.getUTCFullYear())}`;
export const isoDate = date => date.toISOString().slice(0, 10);
export const today = (now = new Date()) => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
export function distance(date, from) {
  const n = Math.round((date - from) / DAY);
  return n === 0 ? 'امروز' : n === 1 ? 'فردا' : n === -1 ? 'دیروز' : n > 0 ? `${fa(n)} روز دیگر` : `${fa(-n)} روز پیش`;
}

// A month as rows of seven, Saturday first; null pads the first and last week.
export function monthGrid(y, m) {
  const first = fromPersian(y, m, 1), cells = Array(weekday(first)).fill(null);
  for (let i = 0; i < monthLength(y, m); i++) cells.push(new Date(+first + i * DAY));
  while (cells.length % 7) cells.push(null);
  return cells;
}

// Same tidying as scripts/occasions.mjs, so the page and the feeds show the same words.
export const tidy = text => fa(latin(text.replace(/\s*\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()));
export function indexYear(rows) {
  const days = new Map();
  for (const row of rows) {
    const events = [...new Map(row.events.map(e => [tidy(e.description), {title: tidy(e.description), holiday: e.is_holiday}])).values()];
    for (const event of events) event.holiday = row.events.some(e => e.is_holiday && tidy(e.description) === event.title);
    if (events.length) days.set(row.date, events);
  }
  return days;
}

// Search ignores the letters and marks people type differently.
export const fold = text => fa(latin(text)).replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ؤ/g, 'و')
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u200c\s]+/g, ' ').trim().toLowerCase();
export function search(days, query, from, limit = 40) {
  const words = fold(query).split(' ').filter(Boolean), start = key(toPersian(from)), found = [];
  if (!words.length || fold(query).length < 2) return {results: [], total: 0};
  for (const [date, events] of days) for (const event of events) {
    const text = fold(event.title); if (words.every(w => text.includes(w))) found.push({date, ...event});
  }
  const ahead = found.filter(f => f.date >= start).sort((a, b) => a.date < b.date ? -1 : 1);
  const past = found.filter(f => f.date < start).sort((a, b) => a.date > b.date ? -1 : 1);
  return {results: [...ahead, ...past].slice(0, limit), total: found.length};
}

export const DATE_STYLES = [
  {id: 'short', feed: 'persian', name: 'کوتاه', sample: '۲۲ مهر'},
  {id: 'weekday', feed: 'persian-weekday', name: 'با روز هفته', sample: 'چهارشنبه، ۲۲ مهر'},
  {id: 'full', feed: 'persian-full', name: 'کامل', sample: 'چهارشنبه، ۲۲ مهر ۱۴۰۵'},
  {id: 'numeric', feed: 'persian-numeric', name: 'عددی', sample: '۱۴۰۵/۰۷/۲۲'},
  {id: 'numeric-short', feed: 'persian-numeric-short', name: 'عددی کوتاه', sample: '۰۷/۲۲'},
  {id: 'none', feed: '', name: 'بدون تاریخ', sample: 'فقط مناسبت‌ها'},
];
// The fewest feeds that show the choice without any day appearing twice.
export function chooseFeeds({date = 'short', events = 'holidays', fridays = false, forecasts = true, separate = false, reminder = false}) {
  const style = DATE_STYLES.find(s => s.id === date).feed, current = forecasts ? '' : '-current', feeds = [];
  const joinable = date === 'short' && !separate;
  if (joinable && events === 'all') feeds.push('combined' + current);
  else if (joinable && events === 'holidays' && forecasts && !fridays) feeds.push('dates-holidays');
  else {
    if (style) feeds.push(style);
    if (events === 'holidays') feeds.push(fridays && forecasts ? 'holidays-with-fridays' : 'holidays' + current);
    else if (events === 'all') feeds.push('occasions' + current);
    else if (events === 'non-holidays') feeds.push('non-holidays' + current);
  }
  if (fridays && !feeds.includes('holidays-with-fridays')) feeds.push('fridays');
  if (reminder) feeds.push('holiday-reminders');
  return feeds;
}
