// jsdom smoke test: node smoke.js  (set JSDOM_PATH if jsdom lives elsewhere)
const { JSDOM } = require(process.env.JSDOM_PATH || '/Users/y444t0f6lp/Claude/Dari Scratchpad/timeblocking-test/node_modules/jsdom');
const html = require('fs').readFileSync(__dirname + '/index.html', 'utf8');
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
const ys = $$('text.lab').map(t => +t.getAttribute('y')).sort((a, b) => a - b);
ok(ys.length === 8 && ys.every((v, i) => !i || v - ys[i - 1] >= 13.9), 'labels spaced ' + ys);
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
await click($('.lgt [data-hi="gar"]')); ok($$('path.ln.dim').length === 7 && $('path.ln.hi'), 'highlight one, grey the rest');
// problem 4: summary generated and beside the chart
ok(/leads at Week 52/.test($('.ins').textContent) && /ranks/.test($('.ins').textContent), 'generated summary');
await click($('[data-act="sum"]')); ok($('.lay.nosum') && !$('.ins'), 'summary hides, chart takes the room');
await click($('[data-act="sum"]'));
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
await click($('[data-drill="news0"]')); ok(/Kabar Senja/.test($('h1').textContent) && $$('.cb').length === 4 && $$('.seg').length === 5, 'segment level with breaks and segments');
ok(/CB = commercial break/.test($('.key').textContent), 'CB legend');
ok($$('#svg text.ax[text-anchor="middle"]')[0].textContent === '18:00', 'minute axis follows the program air time');
const comp = $('[data-act="compet"]'); comp.checked = true; await change(comp);
ok($$('path.ln').length === 8 && $$('path.ln.dim').length === 7, 'competitors greyed, focus line coloured');
await click($('[data-act="gl"]')); ok($$('#svg rect[fill="var(--gain)"]').length === 60 && /Tuned in/.test($('.key').textContent), 'gain and loss bars');
ok(/Biggest drop at/.test($('.ins').textContent), 'segment summary');
// problem 7: tooltip by keyboard
$('#svg').focus(); for (let k = 0; k < 2; k++) { $('#svg').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await sleep(); }
ok(!$('#tip').hidden && /Tuned in/.test($('#tip').textContent) && /Viewers/.test($('#tip').textContent), 'tooltip by keyboard');
await click($('[data-up="0"]')); ok($$('path.ln').length === 8, 'breadcrumb back to stations');
// problem 7: filter count, clear all, empty state
const cb = $('[data-f="city"][value="jkt"]'); cb.checked = false; await change(cb);
ok(/4\/5/.test($('.filters').textContent) && /Clear all/.test($('.filters').textContent), 'filter count + clear all');
await click($('[data-none="age"]')); ok(/No audience selected for Age/.test($('#view').textContent) && !$('#svg'), 'empty state');
await click($('.empty [data-all="age"]')); ok($('#svg'), 'recover from empty');
await click($('[data-act="clearf"]')); ok(!/Clear all/.test($('.filters').textContent), 'clear all filters');
await click($('[data-pop="me"]')); await click($('[data-theme="light"]')); ok(d.body.classList.contains('light'), 'light theme');
await click($('#top [data-style="mb"]')); ok(d.body.classList.contains('mb') && JSON.parse(w.localStorage.getItem('convex-ts-v1')).style === 'mb', 'Mebius style switch');
await click($('#top [data-style="tb"]')); ok(!d.body.classList.contains('mb'), 'back to Time Blocking style');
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
