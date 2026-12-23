// jsdom smoke test: node smoke.js  (set JSDOM_PATH if jsdom lives elsewhere)
const { JSDOM } = require(process.env.JSDOM_PATH || 'jsdom');
const html = require('fs').readFileSync(__dirname + '/demo/index.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL', m)); };
const boot = pre => new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/', pretendToBeVisual: true, beforeParse(w) { if (pre) w.localStorage.setItem('convex-ts-v1', pre); w.matchMedia = () => ({ matches: false, addEventListener() { } }); } });
const sleep = (ms = 40) => new Promise(r => setTimeout(r, ms));
(async () => {
for (const pre of ['x', 'null', '{"v":1}', '{"v":1,"grain":"weeks","metric":"share","path":["zz","qq","yy"],"f":{}}']) { const x = boot(pre), e = []; x.window.addEventListener('error', v => e.push(v.message)); await sleep(); ok(x.window.document.querySelector('#svg') && !e.length, 'state ' + pre + e); }
const w = boot().window, d = w.document, $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)], errs = []; w.addEventListener('error', e => errs.push(e.message));
const click = async el => { if (!el) throw new Error('missing ' + new Error().stack.split('\n')[2]); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await sleep(); };
const ticks = () => $$('#svg text.ax').map(t => t.textContent);
const change = async el => { el.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(); };
await sleep();

// problems 1, 3, 4: real scale, fictional names, no placeholder text
ok(!/Metro TV|iNews|Kompas|CNN|TVOne|ANTV|Trans ?7|MNC|xxxx|lorem/i.test(d.body.textContent + $$('[aria-label]').map(e => e.getAttribute('aria-label')).join(' ')), 'no real stations, no xxxx, no lorem');
ok($$('path.ln').length === 8 && /Share \(% of TV viewers\)/.test($('#svg').textContent), 'stations chart with unit');
const y = ticks().filter(t => /%$/.test(t)); ok(y.length === 5 && y[0] === '0.0%', 'real y scale ' + y.join(','));
// problem 5: end labels never overlap
const ys = $$('.tag').map(t => parseFloat(t.style.top)).sort((a, b) => a - b);
ok(ys.length === 8 && ys.every((v, i) => !i || v - ys[i - 1] >= 24), 'labels spaced ' + ys);
// problem 2: time axes run forward at every grain
for (const g of ['years', 'weeks', 'days', 'hours', 'minutes']) {
  await click($(`[data-grain="${g}"]`));
  const xs = $$('#svg text.ax[text-anchor="middle"]').map(t => t.textContent), mins = xs.map(t => /^\d\d:\d\d$/.test(t) ? +t.slice(0, 2) * 60 + +t.slice(3) : null);
  ok(xs.length >= 3 && (mins[0] == null || mins.every((v, i) => !i || v > mins[i - 1])), g + ' axis ' + xs.join(' '));
}
await click($('[data-grain="weeks"]'));
await click($('[data-metric="viewers"]')); ok(/Viewers \(thousands\)/.test($('#svg').textContent) && ticks().some(t => / k$|M$/.test(t)), 'viewers metric');
await click($('[data-metric="tvr"]'));
// problem 6: highlight one, grey the rest
ok(!$('.lgt') && $$('.tag [data-drill]').length === 8, 'tags carry the names and open the next level, no legend row');
{ const c = $$('.crumbs button'); ok(c.map(x => x.textContent).join() === 'Station,Category,Program,Segment' && c.slice(1).every(x => x.getAttribute('aria-disabled') === 'true' && /first/.test(x.title)), 'unreachable steps disabled with a reason'); await click(c[1]); ok($$('path.ln').length === 8 && /Pick a station first/.test($('#toast').textContent), 'disabled step explains itself'); }
await click($('.tag [data-hi="gar"]')); ok($('.tag.on').textContent === 'Garuda News' && $$('.tag.dim').length === 7 && $('.crumbs [data-drill="gar"]'), 'tag highlights and makes Category reachable'); ok($$('path.ln.dim').length === 7 && $('path.ln.hi'), 'highlight one, grey the rest');
// station list: one tick, tied to the highlight
{ const p = $('[data-pick="0"][value="kan"]'); p.checked = true; await change(p); ok($('.tag.on').textContent === 'Kanal 7' && $$('[data-pick="0"]:checked').length === 1, 'station list highlights'); }
ok($$('.filters summary').map(x => x.firstChild.textContent).join() === 'Age,Gender,SEC,Education,Occupation,Interests,Station,Category,Program,City', 'filter order');
// problem 4: summary generated, closed by default, slides over the chart
ok(!$('#sum') && $('[data-act="sum"]').getAttribute('aria-expanded') === 'false', 'summary closed by default');
await click($('[data-act="sum"]')); ok($('#sum') && $('[data-act="sum"]').getAttribute('aria-expanded') === 'true' && d.activeElement === $('[data-act="sumx"]') && /Kanal 7/.test($('#sum .kh').textContent) && $('#sum .big'), 'summary opens with the headline figure and takes focus');
ok(/leads at Week 52/.test($('.ins').textContent) && /ranks/.test($('.ins').textContent), 'generated summary');
d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(); ok(!$('#sum') && d.activeElement === $('[data-act="sum"]'), 'Escape closes the summary, focus back on the toggle');
await click($('[data-act="sum"]')); await click($('[data-act="sumx"]')); ok(!$('#sum') && d.activeElement === $('[data-act="sum"]'), 'close button does the same');
// range slider: weeks default to the latest 10 of 26; the start handle and presets change the window
ok($$('[data-r]').length === 2 && /Week 43 – Week 52/.test($('.rng').textContent) && /10 of 26/.test($('.rng').textContent), 'range default latest 10 weeks');
{ const a = $('[data-r="a"]'); a.value = '30'; a.dispatchEvent(new d.defaultView.Event('change', { bubbles: true })); await sleep(); ok(/Week 50 – Week 52/.test($('.rng').textContent), 'start handle clamps to 3 points'); }
await click($('[data-rng="26"]')); ok(/26 of 26/.test($('.rng').textContent) && /Week 27/.test($('#svg').textContent), 'preset all weeks');
await click($('[data-grain="days"]')); ok(/14 of 60/.test($('.rng').textContent), 'days keep their own range');
await click($('[data-grain="hours"]')); ok(!$('.rng'), 'no range slider for hours');
await click($('[data-grain="weeks"]')); await click($('[data-rng="10"]'));
// drill station > category > program > segment
await click($('[data-drill="nus"]')); ok($$('path.ln').length === 4 && /Nusa TV by category/.test($('h1').textContent), 'category level');
await click($('[data-drill="news"]')); ok($$('path.ln').length === 5 && $('[data-grain="hours"]').disabled, 'program level, hours disabled');
ok($$('.progs [data-hi]').length === 5 && $$('.progs .on').length === 1 && $$('path.ln.dim').length === 4, 'program list, one chosen, others grey');
await click($('.progs [data-hi="news2"]')); ok(/Laporan Khusus/.test($('.progs .on').textContent) && $('.crumbs [data-drill="news2"]'), 'choose a program from the list');
await click($('[data-drill="news0"]')); ok(/Kabar Senja/.test($('h1').textContent) && $$('.cb').length === 4 && $$('.seg').length === 5, 'segment level with breaks and segments');
ok(/CB = commercial break/.test($('.key').textContent), 'CB legend');
ok($$('#svg text.ax[text-anchor="middle"]')[0].textContent === '18:00', 'minute axis follows the program air time');
const comp = $('[data-act="compet"]'); comp.checked = true; await change(comp);
ok($$('path.ln').length === 8 && $$('path.ln.thin').length === 7 && $$('path.ln.hi').length === 1 && $$('.tag').length === 8, 'competitors thin and named, focus line strong');
await click($('[data-prog="news1"]')); ok(/Warta Malam/.test($('h1').textContent) && $('.progs .on').textContent === 'Warta Malam', 'program list switches program'); await click($('[data-prog="news0"]'));
{ const p = $('[data-pick="0"][value="gar"]'); p.checked = true; await change(p); ok(/Garuda News · News · Kabar Senja/.test($('#svg').textContent), 'station list switches station, keeps the program'); const q = $('[data-pick="0"][value="nus"]'); q.checked = true; await change(q); }
await click($('[data-act="gl"]')); ok($$('#svg rect[fill="var(--gain)"]').length === 60 && /Tuned in/.test($('.key').textContent), 'gain and loss bars');
await click($('[data-act="sum"]')); ok(/Biggest drop at/.test($('.ins').textContent), 'segment summary'); await click($('[data-act="sumx"]'));
// problem 7: tooltip by keyboard
$('#svg').focus(); for (let k = 0; k < 2; k++) { $('#svg').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await sleep(); }
ok(!$('#tip').hidden && /Tuned in/.test($('#tip').textContent) && /Viewers/.test($('#tip').textContent), 'tooltip by keyboard');
await click($('[data-up="0"]')); ok($$('path.ln').length === 8, 'breadcrumb back to stations');
// problem 7: filter count, clear all, empty state
const lines = () => $$('path.ln').map(x => x.getAttribute('d')).join(), allCities = lines();
const cb = $('[data-f="city"][value="jkt"]'); cb.checked = false; await change(cb);
ok(/4\/5/.test($('.filters').textContent) && /Clear all/.test($('.filters').textContent), 'filter count + clear all');
ok(lines() !== allCities, 'city filter changes the lines');
await click($('[data-none="age"]')); ok(/No audience selected for Age/.test($('#view').textContent) && !$('#svg'), 'empty state');
await click($('.empty [data-all="age"]')); ok($('#svg'), 'recover from empty');
await click($('[data-act="clearf"]')); ok(!/Clear all/.test($('.filters').textContent), 'clear all filters');
ok(lines() === allCities, 'clearing filters restores the lines');
await click($('[data-pop="me"]')); await click($('[data-theme="light"]')); ok(d.body.classList.contains('light'), 'light theme');
ok(!$('#top [data-style]'), 'style switch only in the account menu'); await click($('[data-pop="me"]')); await click($('.pop [data-style="mb"]')); ok(d.body.classList.contains('mb') && JSON.parse(w.localStorage.getItem('convex-ts-v1')).style === 'mb', 'Mebius style switch');
await click($('[data-pop="me"]')); await click($('.pop [data-style="tb"]')); ok(!d.body.classList.contains('mb'), 'back to Time Blocking style');
{ // spacing: compact with a mouse, comfort on touch and phones, choice kept through reset
  const cp = () => d.body.classList.contains('compact'), mm = f => { w.matchMedia = q => ({ matches: f(q), addEventListener() { } }); }, at = async x => { w.innerWidth = x; w.dispatchEvent(new w.Event('resize')); await sleep(200); };
  ok(!cp(), 'comfort without a mouse'); mm(q => /fine/.test(q)); await at(1440); ok(cp(), 'compact by default with a mouse');
  await at(390); ok(!cp(), 'phone stays comfort'); await at(1440); mm(q => !/light/.test(q)); await at(1440); ok(!cp(), 'touch laptop starts on comfort');
  await click($('[data-pop="me"]')); await click($('[data-dens="compact"]')); ok(cp() && $('#svg'), 'compact can be chosen');
  await click($('[data-pop="me"]')); await click($('[data-dens="comfort"]')); await click($('[data-pop="me"]')); await click($('.pop [data-act="reset"]')); ok(!cp() && JSON.parse(w.localStorage.getItem('convex-ts-v1')).dens === 'comfort', 'comfort kept after reset');
}
ok(!errs.length, 'no runtime errors ' + errs.join('|'));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.message); process.exit(1); });
