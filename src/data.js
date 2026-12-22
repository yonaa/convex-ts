// Convex demo data library. Fictional stations, programs, cities and audience numbers; deterministic so every load matches.
const TODAY = new Date(2026, 11, 22); // Tue 22 Dec 2026

// Deterministic noise in [-1, 1] from any list of keys.
const hash = (...k) => { let h = 2166136261; for (const c of k.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 20001) / 10000 - 1; };

const STATIONS = [
  { id: 'nus', n: 'Nusa TV', base: 14, trend: .05 },
  { id: 'gar', n: 'Garuda News', base: 11, trend: .22 },
  { id: 'kan', n: 'Kanal 7', base: 13, trend: -.12 },
  { id: 'swa', n: 'Swara TV', base: 9, trend: .15 },
  { id: 'cak', n: 'Cakra TV', base: 10, trend: -.2 },
  { id: 'lin', n: 'Lintas 24', base: 7, trend: .3 },
  { id: 'bin', n: 'Bintang TV', base: 8, trend: -.05 },
  { id: 'sam', n: 'Samudra TV', base: 6, trend: -.1 },
].map((s, i) => ({ ...s, c: `var(--s${i + 1})` }));
// Stations not listed above share the rest of the audience.
const OTHERS = 22;

const CATEGORIES = [
  { id: 'news', n: 'News', w: { nus: .3, gar: .62, kan: .15, swa: .25, cak: .12, lin: .7, bin: .1, sam: .2 } },
  { id: 'ent', n: 'Entertainment', w: { nus: .3, gar: .08, kan: .4, swa: .3, cak: .38, lin: .05, bin: .4, sam: .3 } },
  { id: 'drama', n: 'Drama', w: { nus: .25, gar: .05, kan: .3, swa: .25, cak: .35, lin: .05, bin: .35, sam: .3 } },
  { id: 'sport', n: 'Sport', w: { nus: .15, gar: .25, kan: .15, swa: .2, cak: .15, lin: .2, bin: .15, sam: .2 } },
];
// Programs per category; each station runs its own edition of the slot (fictional titles).
const PROGRAMS = {
  news: [['Kabar Senja', 18], ['Warta Malam', 21], ['Laporan Khusus', 20], ['Sorot Pagi', 6], ['Redaksi 22', 22]],
  ent: [['Panggung Ceria', 19], ['Tawa Bersama', 20], ['Bintang Muda', 17], ['Malam Minggu Seru', 21], ['Kuis Kilat', 18]],
  drama: [['Cinta di Ujung Senja', 20], ['Rumah Kita', 19], ['Langit Biru', 21], ['Jalan Pulang', 18], ['Kisah Kampung', 17]],
  sport: [['Arena Pekan Ini', 19], ['Liga Nusantara Live', 20], ['Sorotan Olahraga', 22], ['Bulu Tangkis Malam', 21], ['Lari Pagi', 6]],
};
// Segments of a 60-minute program: [start minute, length, name]; commercial breaks in between.
const SEGMENTS = {
  news: [[0, 11, 'Headlines'], [14, 12, 'Business news'], [29, 10, 'Special report'], [42, 9, 'In-depth analysis'], [54, 6, 'Health and lifestyle']],
  ent: [[0, 12, 'Opening act'], [15, 11, 'Guest interview'], [29, 11, 'Main game'], [43, 9, 'Audience challenge'], [55, 5, 'Finale']],
  drama: [[0, 13, 'Recap and part 1'], [16, 12, 'Part 2'], [31, 11, 'Part 3'], [45, 10, 'Part 4'], [58, 2, 'Next episode']],
  sport: [[0, 10, 'Pre-match'], [13, 14, 'First half'], [30, 14, 'Second half'], [47, 8, 'Highlights'], [57, 3, 'Results']],
};

const CITIES = [['jkt', 'Jakarta', 9800], ['sby', 'Surabaya', 2900], ['bdg', 'Bandung', 2500], ['mdn', 'Medan', 2100], ['smg', 'Semarang', 1600]]; // universe, thousands of people 5+
// Audience dimensions: [value id, label, share of universe]
const DIMS = {
  age: { n: 'Age', v: [['a1', '5–17', .2], ['a2', '18–24', .14], ['a3', '25–34', .19], ['a4', '35–44', .18], ['a5', '45–54', .14], ['a6', '55+', .15]] },
  gender: { n: 'Gender', v: [['m', 'Male', .5], ['f', 'Female', .5]] },
  sec: { n: 'Socio-economic class', v: [['sa', 'A (upper)', .12], ['sb', 'B', .28], ['sc', 'C', .38], ['sd', 'D–E', .22]] },
  edu: { n: 'Education', v: [['e1', 'Primary', .3], ['e2', 'Secondary', .45], ['e3', 'Diploma or degree', .25]] },
  occ: { n: 'Occupation', v: [['o1', 'Employee', .32], ['o2', 'Self-employed', .2], ['o3', 'Student', .2], ['o4', 'Homemaker', .18], ['o5', 'Not working', .1]] },
  int: { n: 'Interests', v: [['i1', 'News and politics', .3], ['i2', 'Sport', .25], ['i3', 'Music', .25], ['i4', 'Food and travel', .2]] },
};
// Station affinity per audience value (0.7–1.3), seeded.
const AFF = (sid, val) => 1 + .3 * hash('aff', sid, val);

// People using TV (% of universe) by hour of day.
const PUT_HOUR = [8, 5, 4, 4, 6, 12, 18, 16, 12, 11, 11, 12, 14, 13, 12, 13, 17, 24, 34, 42, 46, 43, 33, 18];

const GRAINS = {
  years: { n: 'Years', count: 5, label: i => String(TODAY.getFullYear() - 4 + i) },
  weeks: { n: 'Weeks', count: 26, win: 10, label: i => 'Week ' + (27 + i) },
  days: { n: 'Days', count: 60, win: 14, label: i => { const d = new Date(TODAY); d.setDate(d.getDate() - 59 + i); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); } },
  hours: { n: 'Hours', count: 24, label: i => String(i).padStart(2, '0') + ':00' },
  minutes: { n: 'Minutes', count: 60, label: i => '19:' + String(i).padStart(2, '0') },
};
const METRICS = { tvr: { n: 'TVR', unit: 'TVR (% of universe)' }, share: { n: 'Share', unit: 'Share (% of TV viewers)' }, viewers: { n: 'Viewers', unit: 'Viewers (thousands)' } };
