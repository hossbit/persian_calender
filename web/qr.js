// A small QR encoder: UTF-8 bytes, error correction M, versions 1 to 10 (up to 213 bytes).
const TOTAL = [26,44,70,100,134,172,196,242,292,346], CHECK = [10,16,26,18,24,16,18,22,22,26], BLOCKS = [1,1,1,2,2,4,4,4,5,5];
const ALIGN = [[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
const EXP = new Uint8Array(510), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const times = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;

function checkBytes(data, count) {
  let generator = [1];
  for (let i = 0; i < count; i++) {
    const next = [...generator, 0];
    generator.forEach((g, j) => { next[j + 1] ^= times(g, EXP[i]); });
    generator = next;
  }
  const rest = [...data, ...Array(count).fill(0)];
  for (let i = 0; i < data.length; i++) { const lead = rest[i]; if (lead) generator.forEach((g, j) => { rest[i + j] ^= times(g, lead); }); }
  return rest.slice(data.length);
}
function codewords(bytes, v) {
  const capacity = TOTAL[v] - CHECK[v] * BLOCKS[v], bits = [];
  const put = (value, n) => { for (let i = n - 1; i >= 0; i--) bits.push(value >> i & 1); };
  put(4, 4); put(bytes.length, v < 9 ? 8 : 16); bytes.forEach(b => put(b, 8));
  put(0, Math.min(4, capacity * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);
  const size = Math.floor(capacity / BLOCKS[v]), short = BLOCKS[v] - capacity % BLOCKS[v], blocks = [];
  for (let i = 0, at = 0; i < BLOCKS[v]; i++) { const n = size + (i >= short); blocks.push(data.slice(at, at + n)); at += n; }
  const checks = blocks.map(b => checkBytes(b, CHECK[v])), out = [];
  for (let i = 0; i <= size; i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < CHECK[v]; i++) for (const c of checks) out.push(c[i]);
  return out;
}
const MASKS = [(r,c)=>(r+c)%2, r=>r%2, (r,c)=>c%3, (r,c)=>(r+c)%3, (r,c)=>((r>>1)+Math.floor(c/3))%2, (r,c)=>r*c%2+r*c%3, (r,c)=>(r*c%2+r*c%3)%2, (r,c)=>((r+c)%2+r*c%3)%2];
const remainder = (value, generator, bits) => { let rest = value << bits; for (let i = 31 - Math.clz32(rest); i >= bits; i--) if (rest >> i & 1) rest ^= generator << (i - bits); return value << bits | rest; };

function penalty(m) {
  const n = m.length; let score = 0, dark = 0;
  for (const line of [...m, ...m.map((_, i) => m.map(row => row[i]))]) {
    const text = line.join('');
    for (const run of text.match(/0{5,}|1{5,}/g) ?? []) score += run.length - 2;
    for (let i = 0; i + 11 <= n; i++) { const part = text.slice(i, i + 11); if (part === '10111010000' || part === '00001011101') score += 40; }
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    dark += m[r][c];
    if (r && c && m[r][c] === m[r-1][c] && m[r][c] === m[r][c-1] && m[r][c] === m[r-1][c-1]) score += 3;
  }
  return score + Math.floor(Math.abs(dark * 20 / (n * n) - 10)) * 10;
}
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const v = TOTAL.findIndex((t, i) => bytes.length <= t - CHECK[i] * BLOCKS[i] - (i < 9 ? 2 : 3));
  if (v < 0) throw new RangeError('Text is too long for this QR encoder');
  const n = 21 + 4 * v, base = Array.from({length: n}, () => Array(n).fill(null));
  const set = (r, c, on) => { if (r >= 0 && c >= 0 && r < n && c < n) base[r][c] = on ? 1 : 0; };
  for (const [r, c] of [[3, 3], [3, n - 4], [n - 4, 3]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const ring = Math.max(Math.abs(x), Math.abs(y)); set(r + y, c + x, ring !== 2 && ring !== 4); }
  for (const r of ALIGN[v]) for (const c of ALIGN[v]) if (base[r][c] === null) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(r + y, c + x, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const format = (target, mask) => {
    const code = remainder(mask, 0x537, 10) ^ 0x5412;   // level M is 00
    for (let i = 0; i < 15; i++) {
      const on = code >> i & 1;
      target[i < 6 ? i : i < 8 ? i + 1 : n - 15 + i][8] = on;
      target[8][i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i] = on;
    }
    target[n - 8][8] = 1;
  };
  format(base, 0);
  if (v >= 6) { const code = remainder(v + 1, 0x1f25, 12); for (let i = 0; i < 18; i++) { const a = Math.floor(i / 3), b = n - 11 + i % 3; set(a, b, code >> i & 1); set(b, a, code >> i & 1); } }
  const bits = codewords(bytes, v).flatMap(b => [7,6,5,4,3,2,1,0].map(i => b >> i & 1)), path = [];
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let i = 0; i < n; i++) for (const c of [right, right - 1]) { const r = up ? n - 1 - i : i; if (base[r][c] === null) path.push([r, c]); }
  }
  let best, lowest = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = base.map(row => [...row]);
    path.forEach(([r, c], i) => { m[r][c] = (bits[i] ?? 0) ^ (MASKS[mask](r, c) === 0 ? 1 : 0); });
    format(m, mask);
    const score = penalty(m); if (score < lowest) { lowest = score; best = m; }
  }
  return best;
}
// One path with the four-module quiet zone scanners need.
export function qrPath(text) {
  const m = qrMatrix(text); let d = '';
  m.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${c + 4} ${r + 4}h1v1h-1z`; }));
  return {size: m.length + 8, d};
}
