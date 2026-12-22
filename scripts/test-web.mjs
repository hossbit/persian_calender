import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as c from '../web/calendar.js';
import {qrMatrix,qrPath} from '../web/qr.js';

// Every day of the converter's range goes there and back, and months follow one another.
let previous;
for(let t=+c.fromPersian(c.FIRST_YEAR,1,1);t<=+c.fromPersian(c.LAST_YEAR,12,29);t+=c.DAY) {
 const date=new Date(t),p=c.toPersian(date); assert.equal(+c.fromPersian(p.y,p.m,p.d),t,c.key(p));
 if(previous)assert(p.d===previous.d+1||(p.d===1&&previous.d===c.monthLength(previous.y,previous.m)),c.key(p));
 previous=p;
}
assert.equal(c.isoDate(c.fromPersian(1403,12,30)),'2025-03-20'); assert.equal(c.fromPersian(1404,12,30),null); assert.equal(c.fromPersian(1405,7,31),null);
assert.equal(c.isoDate(c.fromPersian(1405,7,22)),'2026-10-14'); assert.equal(c.longPersian(new Date('2026-10-14')),'چهارشنبه، ۲۲ مهر ۱۴۰۵');
assert.equal(c.fromGregorian(2025,2,29),null); assert.equal(c.isoDate(c.fromGregorian(2024,2,29)),'2024-02-29'); assert.equal(c.fromPersian(NaN,1,1),null);
for(let m=1;m<=12;m++){const grid=c.monthGrid(1405,m);assert.equal(grid.length%7,0);assert.equal(grid.filter(Boolean).length,c.monthLength(1405,m));grid.forEach((d,i)=>d&&assert.equal(c.weekday(d),i%7));}
assert.equal(c.distance(new Date('2026-10-16'),new Date('2026-10-14')),'۲ روز دیگر');

// The page shows the same words, holidays and days as the feeds.
const days=new Map(readdirSync('data/occasions').filter(f=>/^\d{4}\.json$/.test(f)).flatMap(f=>[...c.indexYear(JSON.parse(readFileSync('data/occasions/'+f,'utf8')))]));
const events=readFileSync('feeds/occasions.ics','utf8').replaceAll('\r\n ','').split('BEGIN:VEVENT\r\n').slice(1);
for(const event of events) {
 const [,y,m,d]=event.match(/^DTSTART;VALUE=DATE:(\d{4})(\d\d)(\d\d)/m); const found=days.get(c.key(c.toPersian(c.fromGregorian(+y,+m,+d)))); assert(found,event);
 const title=event.match(/^SUMMARY;LANGUAGE=fa:(.+)\r$/m)[1].replace(/\\([;,\\])/g,'$1').replace(/^پیش‌بینی: /,'');
 assert.equal((found.some(e=>e.holiday)?'تعطیل: ':'')+found.map(e=>e.title).join('؛ '),title);
}
const from=c.fromPersian(1405,1,1); const hit=c.search(days,'نوروز',from); assert(hit.total>=hit.results.length&&hit.results[0].date==='1405-01-01');
assert.equal(c.search(days,'عيد‌نوروز',from).total,c.search(days,'عید نوروز',from).total,'Arabic letters and half-spaces'); assert.equal(c.search(days,' ',from).total,0);

// Every combination of answers leads to existing links, with nothing shown twice.
const known=new Set(JSON.parse(readFileSync('feeds/subscriptions.json','utf8')).calendars.map(f=>{assert.equal(f.url,c.FEEDS+f.id+'.ics');return f.id;}));
const covers={persian:'D','dates-holidays':'DH',combined:'DHO','combined-current':'DHO',holidays:'H','holidays-current':'H','holidays-with-fridays':'HF',fridays:'F',occasions:'HO','occasions-current':'HO','non-holidays':'O','non-holidays-current':'O','holiday-reminders':'R'};
const used=new Set(); const yes=[false,true];
for(const {id,feed} of c.DATE_STYLES)for(const kind of ['none','holidays','all','non-holidays'])for(const fridays of yes)for(const forecasts of yes)for(const separate of yes)for(const reminder of yes) {
 const feeds=c.chooseFeeds({date:id,events:kind,fridays,forecasts,separate,reminder}); const label=JSON.stringify({id,kind,fridays,forecasts,separate,reminder,feeds});
 for(const f of feeds){assert(known.has(f),label);used.add(f);if(!forecasts)assert(!['holidays','occasions','non-holidays','combined','dates-holidays','holidays-with-fridays'].includes(f),label);}
 const shown=feeds.map(f=>covers[f]??'D').join(''); const wanted=(feed?'D':'')+({none:'',holidays:'H',all:'HO','non-holidays':'O'})[kind]+(fridays?'F':'')+(reminder?'R':'');
 assert.equal([...shown].sort().join(''),[...wanted].sort().join(''),label);
 if(separate)assert(!feeds.some(f=>f.startsWith('combined')||f==='dates-holidays'),label);
}
assert.deepEqual([...known].filter(f=>!used.has(f)),[],'every feed can be reached from the page');

// These matrices were read back correctly by an independent decoder (zbar); any change must be checked again.
const digest=text=>createHash('sha256').update(qrMatrix(text).flat().join('')).digest('hex').slice(0,16);
assert.equal(qrMatrix('a').length,21); assert.throws(()=>qrMatrix('x'.repeat(214)),RangeError); assert.equal(qrPath('a').size,29);
const golden={a:'2e7add7dfd3288d4',[c.FEEDS+'persian.ics']:'a69b342a3b571d9d',['x'.repeat(213)]:'f673820bb5ccd3f0'};
for(const [text,hash] of Object.entries(golden))assert.equal(digest(text),hash,text.slice(0,20));

// The page loads nothing from other sites, and every element the script needs is there.
const page=readFileSync('index.html','utf8'); const script=readFileSync('web/app.js','utf8');
for(const [,file] of page.matchAll(/(?:src|href)="((?!https?:|#)[^"]+)"/g))assert(existsSync(file.split('#')[0]),file);
assert(!/<(?:script|img|link)[^>]+(?:src|href)="https?:/.test(page)); assert(!/ style=| on[a-z]+=/.test(page));
for(const [,id] of script.matchAll(/\$\('([\w-]+)'\)/g))assert(page.includes(`id="${id}"`),id);
console.log('Web page checks passed.');
