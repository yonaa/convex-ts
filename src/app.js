{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const grp = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const CHEV = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>';
const RIGHT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 6 6 6-6 6"/></svg>';
const USER = { n: 'Rani Prameswari', role: 'Audience analyst' };

/* ---------- state ---------- */
const KEY = 'convex-ts-v1';
const allF = () => Object.fromEntries([['city', CITIES.map(c => c[0])], ...Object.entries(DIMS).map(([k, d]) => [k, d.v.map(v => v[0])])]);
const fresh = () => ({ v: 1, grain: 'weeks', metric: 'share', path: [], hi: null, sum: true, compet: false, gl: false, theme: '', f: allF() });
let S, pop = null, drawer = false, hover = null, ready = false, D = null, geo = null;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
const okS = x => x && x.v === 1 && (x.rng == null || typeof x.rng === 'object') && GRAINS[x.grain] && METRICS[x.metric] && Array.isArray(x.path) && x.path.length <= 3 && x.f && Object.keys(allF()).every(k => Array.isArray(x.f[k]));
if (!okS(S)) S = fresh();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };

/* ---------- audience model ---------- */
const sel = k => new Set(S.f[k]);
const universe = () => CITIES.filter(c => sel('city').has(c[0])).reduce((a, c) => a + c[2], 0) * Object.entries(DIMS).reduce((a, [k, d]) => a * d.v.filter(v => sel(k).has(v[0])).reduce((x, v) => x + v[2], 0), 1);
const affinity = sid => Object.entries(DIMS).reduce((a, [k, d]) => { const vs = d.v.filter(v => sel(k).has(v[0])), w = vs.reduce((x, v) => x + v[2], 0); return w ? a * vs.reduce((x, v) => x + v[2] * AFF(sid, v[0]), 0) / w : a; }, 1);
const STATION = id => STATIONS.find(s => s.id === id), CAT = id => CATEGORIES.find(c => c.id === id);
const hourOf = (g, t) => g === 'hours' ? t : g === 'minutes' ? 19 : null;
// Share (% of TV viewers) per station at time t, normalised so the listed stations hold 100 - OTHERS.
const shares = (g, t) => {
  const n = GRAINS[g].count, prog = n > 1 ? t / (n - 1) - .5 : 0, h = hourOf(g, t);
  const raw = STATIONS.map(s => {
    const slot = h == null ? 1 : 1 + .5 * CAT('news').w[s.id] * ([5, 6, 7, 18].includes(h) ? 1 : 0) + .5 * CAT('drama').w[s.id] * (h >= 19 && h <= 21 ? 1 : 0);
    return s.base * affinity(s.id) * (1 + (h == null ? s.trend * prog * 2 : 0)) * slot * (1 + .07 * hash(s.id, g, t));
  });
  const sum = raw.reduce((a, b) => a + b, 0);
  return Object.fromEntries(STATIONS.map((s, i) => [s.id, raw[i] / sum * (100 - OTHERS)]));
};
const put = (g, t) => g === 'hours' ? PUT_HOUR[t] : g === 'minutes' ? PUT_HOUR[19] * (1 + .03 * hash('put', t)) : 19 * (1 + .04 * hash('put', g, t));
// One share value expressed in all three measures for a given people-using-TV level.
const conv = (share, p, u) => ({ share, tvr: share / 100 * p, viewers: share / 100 * p / 100 * u });

/* ---------- series per drill level ---------- */
const level = () => S.path.length;
const effGrain = () => level() === 3 ? 'minutes' : level() === 2 && ['hours', 'minutes'].includes(S.grain) ? 'days' : S.grain;
const progs = cid => PROGRAMS[cid].map(([n, h], i) => ({ id: cid + i, n, h }));
const build = () => {
  const g = effGrain(), n = GRAINS[g].count, u = universe(), [sid, cid, pid] = S.path;
  // Minute labels follow the program's own air time at segment level.
  const hh = level() === 3 ? String(progs(cid).find(x => x.id === pid).h).padStart(2, '0') : null;
  const xs = Array.from({ length: n }, (_, t) => hh ? hh + ':' + String(t).padStart(2, '0') : GRAINS[g].label(t));
  const out = { g, xs, series: [], bands: [], segs: [] };
  const rg = rangeOf(g);
  if (level() === 0) out.series = STATIONS.map(s => ({ id: s.id, n: s.n, c: s.c, drill: true, pts: xs.map((_, t) => conv(shares(g, t)[s.id], put(g, t), u)) }));
  if (level() === 1) out.series = CATEGORIES.map((c, i) => ({ id: c.id, n: c.n, c: `var(--s${i + 1})`, drill: true, pts: xs.map((_, t) => conv(shares(g, t)[sid] * c.w[sid] * (1 + .12 * hash(sid, c.id, g, t)), put(g, t), u)) }));
  if (level() === 2) out.series = progs(cid).map((p, i) => ({ id: p.id, n: p.n, c: `var(--s${i + 1})`, drill: true, sub: String(p.h).padStart(2, '0') + ':00', pts: xs.map((_, t) => conv(shares('hours', p.h)[sid] * CAT(cid).w[sid] * 2.2 * (1 + .35 * hash(p.id, sid)) * (1 + .1 * hash(p.id, sid, g, t)), PUT_HOUR[p.h], u)) }));
  if (level() === 3) {
    const segs = SEGMENTS[cid], segAt = m => segs.find(([s, l]) => m >= s && m < s + l), inCB = m => !segAt(m);
    const p = progs(cid).find(x => x.id === pid), base = shares('hours', p.h)[sid] * CAT(cid).w[sid] * 2.2 * (1 + .35 * hash(p.id, sid)), pv = m => PUT_HOUR[p.h] * (1 + .03 * hash('put', m));
    let lvl = 1;
    const curve = xs.map((_, m) => { const sg = segAt(m); lvl = Math.max(.55, Math.min(1.35, lvl * (inCB(m) ? .9 : sg && m === sg[0] ? 1.08 : 1.004 + .012 * hash(pid, sid, m)))); return lvl; });
    out.series = [{ id: sid, n: STATION(sid).n, c: STATION(sid).c, pts: xs.map((_, m) => conv(base * curve[m], pv(m), u)) }];
    if (S.compet) STATIONS.filter(s => s.id !== sid).forEach(s => out.series.push({ id: s.id, n: s.n, c: s.c, pts: xs.map((_, m) => conv(shares('hours', p.h)[s.id] * (1 + .06 * hash(s.id, pid, m)), pv(m), u)) }));
    // Gain and loss per minute: loss is churn plus extra during breaks; gain makes the net change add up exactly.
    const v = out.series[0].pts.map(x => x.viewers);
    out.gl = v.map((x, m) => { if (!m) return { gain: 0, loss: 0 }; const loss = v[m - 1] * (.025 + (inCB(m) ? .07 : 0)) * (1 + .3 * Math.abs(hash('l', pid, m))), gain = Math.max(0, x - v[m - 1] + loss); return { gain, loss: gain - (x - v[m - 1]) }; });
    out.segs = segs; out.bands = segs.map(([s, l], i) => [s + l, segs[i + 1]?.[0] ?? 60]).filter(([a, b]) => b > a); out.prog = p; out.segAt = segAt;
  }
  if (rg) { out.full = { xs: out.xs, series: out.series }; out.rg = rg; out.xs = xs.slice(rg[0], rg[1] + 1); out.series = out.series.map(se => ({ ...se, pts: se.pts.slice(rg[0], rg[1] + 1) })); }
  return out;
};
/* Weeks and days keep a longer history; the range slider picks the window shown (at least 3 points). */
const rangeOf = g => { const G = GRAINS[g]; if (!G.win) return null; const r = S.rng?.[g], n = G.count; return Array.isArray(r) && r[0] >= 0 && r[1] < n && r[1] - r[0] >= 2 ? r : [n - G.win, n - 1]; };
const setRange = (g, a, b, moved) => { const n = GRAINS[g].count; a = Math.max(0, Math.min(n - 3, a)); b = Math.max(2, Math.min(n - 1, b)); if (b - a < 2) moved === 'a' ? a = b - 2 : b = a + 2; S.rng = { ...(S.rng || {}), [g]: [a, b] }; };
const rangeBar = () => {
  if (!D?.rg) return '';
  const g = D.g, n = GRAINS[g].count, [a, b] = D.rg, f = D.full.series.find(x => x.id === S.hi) || D.full.series[0], v = f.pts.map(p => p[S.metric]), mx = Math.max(...v), mn = Math.min(...v);
  const path = v.map((y, i) => `${i ? 'L' : 'M'}${(i / (n - 1) * 100).toFixed(2)},${(26 - (y - mn) / (mx - mn || 1) * 22).toFixed(2)}`).join('');
  const L = a / (n - 1) * 100, R = b / (n - 1) * 100, presets = [[GRAINS[g].win, 'Latest ' + GRAINS[g].win], [n, 'All ' + n]];
  return `<div class="rng" aria-label="Time range"><div class="row wrap" style="justify-content:space-between;gap:6px"><span class="s muted">Showing <b class="strong">${esc(D.full.xs[a])} – ${esc(D.full.xs[b])}</b> · ${b - a + 1} of ${n} ${GRAINS[g].n.toLowerCase()}</span><span class="row" style="gap:4px">${presets.map(([k, l]) => `<button class="btn q sm" data-rng="${k}" aria-pressed="${b === n - 1 && b - a + 1 === k}">${l}</button>`).join('')}</span></div>
    <div class="rtrack"><svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/></svg><div class="rsel" style="left:${L}%;width:${R - L}%"></div>
    <input type="range" min="0" max="${n - 1}" value="${a}" data-r="a" aria-label="Range start" aria-valuetext="${esc(D.full.xs[a])}"><input type="range" min="0" max="${n - 1}" value="${b}" data-r="b" aria-label="Range end" aria-valuetext="${esc(D.full.xs[b])}"></div></div>`;
};

/* ---------- formatting ---------- */
const fmt = (v, m = S.metric) => m === 'viewers' ? (Math.abs(v) >= 1000 ? (v / 1000).toFixed(2) + ' M' : grp(v) + ' k') : v.toFixed(m === 'tvr' ? 2 : 1) + (m === 'share' ? '%' : '');
const signed = v => (v >= 0 ? '+' : '−') + fmt(Math.abs(v));
const nice = mx => { const p = 10 ** Math.floor(Math.log10(mx || 1)), f = mx / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };

/* ---------- chart (SVG) ---------- */
const chart = () => {
  const box = $('#chart'); if (!box) return;
  const W = Math.max(300, box.clientWidth || 900), mob = W < 560, H = mob ? 300 : 430, gl = level() === 3 && S.gl, seg = level() === 3;
  const m = { l: mob ? 42 : 58, r: mob ? 8 : 120, t: seg ? 58 : 24, b: 32 }, pw = W - m.l - m.r, ph = H - m.t - m.b, n = D.xs.length;
  const X = i => m.l + (n === 1 ? pw / 2 : i / (n - 1) * pw);
  let Y, yticks, yl;
  if (gl) { const mx = nice(Math.max(...D.gl.map(x => Math.max(x.gain, x.loss)))); Y = v => m.t + ph / 2 - v / mx * ph / 2; yticks = [-mx, -mx / 2, 0, mx / 2, mx]; yl = 'Viewers per minute (thousands): tuned in above, left below'; }
  else { const mx = nice(Math.max(...D.series.flatMap(s => s.pts.map(p => p[S.metric]))) * 1.08); Y = v => m.t + ph - v / mx * ph; yticks = [0, .25, .5, .75, 1].map(k => k * mx); yl = METRICS[S.metric].unit; }
  const step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(pw / (mob ? 58 : 76)))));
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(yl)}, by ${GRAINS[D.g].n.toLowerCase()}. Use the arrow keys to read values." tabindex="0" id="svg"><text class="axt" x="0" y="11">${esc(yl)}</text>`;
  s += yticks.map(v => `<line class="grid" x1="${m.l}" x2="${m.l + pw}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${gl ? grp(Math.abs(v)) : fmt(v)}</text>`).join('');
  s += D.xs.map((x, i) => i % step === 0 ? `<text class="ax" x="${X(i)}" y="${H - 10}" text-anchor="middle">${esc(x)}</text>` : '').join('');
  s += '<g id="band"></g>';
  if (seg) {
    const cw = pw / (n - 1);
    s += D.bands.map(([a, b]) => `<g class="cb"><rect x="${X(a) - cw / 2}" y="${m.t}" width="${(b - a) * cw}" height="${ph}"/><text x="${X((a + b - 1) / 2)}" y="${m.t + ph - 6}" text-anchor="middle">CB</text></g>`).join('');
    s += D.segs.map(([st, , name], i) => `<g class="seg"><line class="grid" x1="${X(st)}" x2="${X(st)}" y1="${m.t - 20 + (i % 2) * 13}" y2="${m.t + ph}" stroke-dasharray="2 3"/><text x="${X(st) + 3}" y="${m.t - 22 + (i % 2) * 13}">${esc(mob ? name.split(' ')[0] : name)}</text></g>`).join('');
  }
  if (gl) {
    const bw = Math.max(2, pw / n * .7);
    s += `<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--muted)"/>` + D.gl.map((x, i) => `<rect x="${X(i) - bw / 2}" y="${Y(x.gain)}" width="${bw}" height="${Y(0) - Y(x.gain)}" rx="2" fill="var(--gain)"/><rect x="${X(i) - bw / 2}" y="${Y(0)}" width="${bw}" height="${Y(-x.loss) - Y(0)}" rx="2" fill="var(--loss)"/>`).join('');
  } else {
    const focus = seg ? D.series[0].id : D.series.some(x => x.id === S.hi) ? S.hi : null;
    const fs = D.series.find(x => x.id === focus);
    if (fs) s += `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${fs.c};stop-opacity:.16"/><stop offset="1" style="stop-color:${fs.c};stop-opacity:0"/></linearGradient></defs><path fill="url(#ga)" d="${fs.pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[S.metric]).toFixed(1)).join('')}L${X(n - 1)} ${m.t + ph}L${X(0)} ${m.t + ph}Z"/>`;
    s += D.series.slice().sort((a, b) => (a.id === focus) - (b.id === focus)).map(se => `<path class="ln ${focus && se.id !== focus ? 'dim' : focus ? 'hi' : ''}" style="stroke:${se.c}" d="${se.pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[S.metric]).toFixed(1)).join('')}"/>`).join('');
    if (!mob) {
      // End labels sorted by value and pushed apart so they never overlap.
      const labs = D.series.map(se => ({ se, y: Y(se.pts[n - 1][S.metric]) })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < labs.length; i++) labs[i].y = Math.max(labs[i].y, labs[i - 1].y + 14);
      const over = labs.length ? labs[labs.length - 1].y - (m.t + ph) : 0; if (over > 0) labs.forEach(l => l.y -= over);
      s += labs.map(({ se, y }) => `<text class="lab ${focus && se.id !== focus ? 'dim' : ''}" data-hi="${se.id}" x="${m.l + pw + 8}" y="${y + 4}" style="fill:${se.c}">${esc(se.n)}</text>`).join('');
    }
  }
  s += `<g id="hov"></g><rect id="hit" x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" fill="transparent"/></svg><div class="tip" id="tip" hidden></div>`;
  box.innerHTML = s; geo = { X, Y, m, pw, ph, n, W, gl };
  if (hover != null) showHover(Math.min(hover, n - 1));
};
const showHover = i => {
  const tip = $('#tip'); if (!tip || !geo) return;
  hover = i; const { X, Y, m, ph, W, gl } = geo;
  if (i == null) { $('#hov').innerHTML = ''; $('#band').innerHTML = ''; tip.hidden = true; return; }
  const cw = Math.max(8, Math.min(44, geo.pw / Math.max(1, geo.n - 1)));
  $('#band').innerHTML = `<rect x="${X(i) - cw / 2}" y="${m.t}" width="${cw}" height="${ph}" rx="6" fill="var(--asoft)"/>`;
  const focus = level() === 3 ? D.series[0].id : S.hi, row = (c, l, v, dim) => `<div class="r" ${dim ? 'style="opacity:.55"' : ''}><i style="background:${c}"></i><span class="ell">${esc(l)}</span><span class="num">${v}</span></div>`;
  $('#hov').innerHTML = `<line class="xh" x1="${X(i)}" x2="${X(i)}" y1="${m.t}" y2="${m.t + ph}"/>` + (gl ? '' : D.series.filter(se => !focus || se.id === focus).map(se => `<circle cx="${X(i)}" cy="${Y(se.pts[i][S.metric])}" r="4" style="fill:${se.c}" stroke="var(--surface)" stroke-width="2"/>`).join(''));
  let body;
  if (level() === 3) {
    const p = D.series[0].pts[i], g = D.gl[i], sg = D.segAt(i);
    body = `<div class="strong">${esc(D.xs[i])} · ${esc(sg ? sg[2] : 'Commercial break')}</div>${row('var(--gain)', 'Tuned in', grp(g.gain) + ' k')}${row('var(--loss)', 'Left', grp(g.loss) + ' k')}${row('transparent', 'Viewers', fmt(p.viewers, 'viewers'))}${row('transparent', 'TVR', fmt(p.tvr, 'tvr'))}${row('transparent', 'Share', fmt(p.share, 'share'))}`
      + (S.compet && !gl ? '<div class="muted" style="margin-top:4px">Top competitors</div>' + D.series.slice(1).sort((a, b) => b.pts[i][S.metric] - a.pts[i][S.metric]).slice(0, 3).map(se => row(se.c, se.n, fmt(se.pts[i][S.metric]))).join('') : '');
  } else body = `<div class="strong">${esc(D.xs[i])}</div>` + D.series.slice().sort((a, b) => b.pts[i][S.metric] - a.pts[i][S.metric]).map(se => row(se.c, se.n, fmt(se.pts[i][S.metric]), focus && se.id !== focus)).join('');
  tip.innerHTML = body; tip.hidden = false;
  const bw = $('#chart').clientWidth || W, sx = bw / W, x = X(i) * sx, tw = tip.offsetWidth || 200;
  tip.style.left = (x + 14 + tw > bw - 4 ? Math.max(4, x - tw - 14) : x + 14) + 'px'; tip.style.top = (m.t * sx + 4) + 'px';
};

/* ---------- side: legend + summary ---------- */
// Legend at the top of the chart card: name, current value, tap to highlight, arrow to open the next level.
const legend = () => D.series.length < 2 ? '' : `<div class="lgt" role="group" aria-label="Series, tap to highlight">${D.series.map(se => `<span class="lgi ${S.hi && S.hi !== se.id ? 'off' : ''}"><button data-hi="${se.id}" aria-pressed="${S.hi === se.id}"><span class="row" style="gap:6px"><span class="sw" style="background:${se.c}"></span><span class="ell">${esc(se.n)}</span></span><span class="num">${fmt(se.pts[se.pts.length - 1][S.metric])}${se.sub ? ` <span class="muted s">${se.sub}</span>` : ''}</span></button>${se.drill ? `<button class="go" data-drill="${se.id}" aria-label="Open ${esc(se.n)}">${RIGHT}</button>` : ''}</span>`).join('')}</div>`;
// Headline above the chart: the focused (or leading) series, its latest value and change since the first point.
const kpiHead = () => {
  const n = D.xs.length, seg = level() === 3, f = seg ? D.series[0] : D.series.find(x => x.id === S.hi) || D.series.slice().sort((a, b) => b.pts[n - 1][S.metric] - a.pts[n - 1][S.metric])[0];
  const metric = seg && S.gl ? 'viewers' : S.metric, v = f.pts[n - 1][metric], d = v - f.pts[0][metric], up = d >= 0;
  return `<div class="kh"><div class="row" style="gap:8px"><span class="ic" style="background:${f.c}"></span><span class="strong">${esc(f.n)}</span><span class="muted s">${seg ? 'end of program' : S.hi ? 'highlighted' : 'leader'} · ${esc(D.xs[n - 1])}</span></div>
  <div class="row" style="gap:10px;align-items:baseline"><span class="big num">${fmt(v, metric)}</span><span class="chipd ${up ? 'up' : 'dn'}">${up ? '▲' : '▼'} ${up ? 'up' : 'down'} ${fmt(Math.abs(d), metric)}</span><span class="s muted">since ${esc(D.xs[0])}</span></div></div>`;
};
const audienceText = () => { const c = sel('city'), parts = [c.size === CITIES.length ? 'all 5 cities' : CITIES.filter(x => c.has(x[0])).map(x => x[1]).join(', ')]; Object.entries(DIMS).forEach(([k, d]) => { const s = sel(k); if (s.size < d.v.length) parts.push(d.v.filter(v => s.has(v[0])).map(v => v[1]).join(', ')); }); return parts.join('; '); };
const insights = () => {
  const n = D.xs.length, M = METRICS[S.metric].n, last = se => se.pts[n - 1][S.metric], out = [];
  if (level() === 3) {
    const v = D.series[0].pts.map(p => p.viewers), pk = v.indexOf(Math.max(...v)), lm = D.gl.reduce((a, x, i) => x.loss > D.gl[a].loss ? i : a, 1);
    const kept = D.segs.map(([st, l, nm]) => [nm, (v[Math.min(59, st + l - 1)] - v[st]) / v[st]]).sort((a, b) => b[1] - a[1]), pct = x => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(0) + '%';
    out.push(`Peak at ${D.xs[pk]}: ${fmt(v[pk], 'viewers')} viewers, during ${esc(D.segAt(pk)?.[2] || 'a break')}.`);
    out.push(`Biggest drop at ${D.xs[lm]}: ${grp(D.gl[lm].loss)} k left${D.segAt(lm) ? '' : ' during a commercial break'}.`);
    out.push(`${esc(kept[0][0])} kept its audience best (${pct(kept[0][1])}); ${esc(kept.at(-1)[0])} kept it least (${pct(kept.at(-1)[1])}).`);
    if (S.compet) { const top = D.series.slice(1).sort((a, b) => b.pts[30][S.metric] - a.pts[30][S.metric])[0]; out.push(`Strongest competitor in this slot: ${esc(top.n)}, ${fmt(top.pts[30][S.metric])} ${M} at ${D.xs[30]}.`); }
  } else {
    const r = D.series.slice().sort((a, b) => last(b) - last(a)), ch = D.series.map(se => [se, last(se) - se.pts[0][S.metric]]).sort((a, b) => b[1] - a[1]);
    out.push(`${esc(r[0].n)} leads at ${D.xs[n - 1]} with ${fmt(last(r[0]))} ${M}${r[1] ? `, ahead of ${esc(r[1].n)} (${fmt(last(r[1]))})` : ''}.`);
    out.push(`${esc(ch[0][0].n)} grew the most since ${D.xs[0]} (${signed(ch[0][1])}); ${esc(ch.at(-1)[0].n)} ${ch.at(-1)[1] < 0 ? 'fell the most' : 'grew the least'} (${signed(ch.at(-1)[1])}).`);
    const h = D.series.find(se => se.id === S.hi); if (h) out.push(`${esc(h.n)} ranks ${r.indexOf(h) + 1} of ${r.length} at ${D.xs[n - 1]}.`);
  }
  out.push(`Audience: ${esc(audienceText())}; about ${universe() >= 1000 ? (universe() / 1000).toFixed(1) + " million" : grp(universe()) + " thousand"} people.`);
  return `<ol class="ins">${out.map((x, i) => `<li><b class="k">${i + 1}</b><span>${x}</span></li>`).join('')}</ol>`;
};

/* ---------- filters ---------- */
const nChanged = () => Object.entries(allF()).filter(([k, v]) => S.f[k].length < v.length).length;
const filterPanel = () => {
  const groups = [['city', 'City', CITIES]].concat(Object.entries(DIMS).map(([k, d]) => [k, d.n, d.v]));
  return `<aside class="filters ${drawer ? 'open' : ''}" aria-label="Audience filters"><div class="head" style="padding-bottom:6px"><span class="over">Audience</span>${nChanged() ? '<button class="link s" data-act="clearf">Clear all</button>' : '<span class="s muted">Everyone</span>'}<button class="ghost mob" data-act="drawer" aria-label="Close filters" style="width:36px;height:36px">✕</button></div>
  ${groups.map(([k, l, vs]) => { const s = sel(k), part = s.size < vs.length; return `<details ${part || k === 'city' ? 'open' : ''}><summary>${esc(l)} <span class="row" style="gap:6px">${part ? `<span class="n">${s.size}/${vs.length}</span>` : ''}${CHEV}</span></summary><div class="opts">${vs.map(([id, lab]) => `<label class="chk"><input type="checkbox" data-f="${k}" value="${id}" ${s.has(id) ? 'checked' : ''}>${esc(lab)}</label>`).join('')}<div class="row s" style="gap:14px"><button class="link" data-all="${k}">All</button><button class="link" data-none="${k}">None</button></div></div></details>`; }).join('')}</aside>${drawer ? '<div class="scrim" data-act="drawer"></div>' : ''}`;
};
const emptyDim = () => { const k = Object.keys(allF()).find(k => !S.f[k].length); return k ? [k, k === 'city' ? 'City' : DIMS[k].n] : null; };

/* ---------- shell + render ---------- */
const crumbs = () => {
  const [sid, cid, pid] = S.path, items = [['Stations', 0], sid && [STATION(sid).n, 1], cid && [CAT(cid).n, 2], pid && [progs(cid).find(p => p.id === pid).n, 3]].filter(Boolean);
  return `<nav class="crumbs" aria-label="Drill level">${items.map(([l, d], i) => (i ? '<i>›</i>' : '') + (i === items.length - 1 ? `<span aria-current="page">${esc(l)}</span>` : `<a href="#" data-up="${d}">${esc(l)}</a>`)).join('')}${level() < 3 ? `<i>›</i><span class="s" style="font-weight:500">${['Pick a station', 'Pick a category', 'Pick a program'][level()]}</span>` : ''}</nav>`;
};
const shell = () => { $('#top').innerHTML = `<div class="logo"><b></b>Convex <small>TV audience</small></div><span class="sp"></span>
  <div class="sg dsk" role="group" aria-label="Visual style">${[['tb', 'Time Blocking'], ['mb', 'Mebius']].map(([k, l]) => `<button aria-pressed="${(S.style || 'tb') === k}" data-style="${k}">${l}</button>`).join('')}</div>
  <div class="ddw"><button class="dd" data-pop="me" aria-haspopup="true" aria-expanded="${pop === 'me'}" aria-label="Account and theme"><span class="av" style="--c:#2b7b77">RP</span><span class="dsk">Rani</span> ${CHEV}</button>${pop === 'me' ? `<div class="pop" role="menu"><div style="padding:8px 12px"><div class="strong">${USER.n}</div><div class="s muted">${USER.role}</div></div><div class="over" style="padding:6px 12px">Theme</div>${[['', 'System'], ['dark', 'Dark'], ['light', 'Light']].map(([k, l]) => `<button role="menuitemradio" aria-checked="${S.theme === k}" data-theme="${k}">${l}</button>`).join('')}${matchMedia('(pointer: fine)').matches && innerWidth > 800 ? `<div class="over" style="padding:6px 12px">Spacing</div>${[['comfort', 'Comfort'], ['compact', 'Compact']].map(([k, l]) => `<button role="menuitemradio" aria-checked="${wantCompact() === (k === 'compact')}" data-dens="${k}">${l}</button>`).join('')}` : ''}<div class="over" style="padding:6px 12px">Style</div>${[['tb', 'Time Blocking'], ['mb', 'Mebius']].map(([k, l]) => `<button role="menuitemradio" aria-checked="${(S.style || 'tb') === k}" data-style="${k}">${l}</button>`).join('')}<button role="menuitem" data-act="reset">Reset view</button></div>` : ''}</div>`; };
// Compact is the default with a mouse; a touch screen starts on Comfort until the user picks Compact
const wantCompact = () => S.dens ? S.dens === 'compact' : !matchMedia('(any-pointer: coarse)').matches;
const compactOn = () => wantCompact() && matchMedia('(pointer: fine)').matches && innerWidth > 800;
const applyTheme = () => { const a = document.documentElement.dataset.theme, th = S.theme || a || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'); document.body.classList.toggle('light', th === 'light'); document.body.classList.toggle('mb', S.style === 'mb'); document.body.classList.toggle('compact', compactOn()); };
const sw = c => `<span style="display:inline-block;width:14px;height:10px;border-radius:2px;background:${c}"></span>`;
const render = () => {
  applyTheme(); shell();
  const empty = emptyDim(), g = effGrain(), lv = level();
  D = empty ? null : build();
  const grains = Object.entries(GRAINS).map(([k, x]) => { const dis = lv === 3 ? k !== 'minutes' : lv === 2 && ['hours', 'minutes'].includes(k); return `<button aria-pressed="${g === k}" data-grain="${k}" ${dis ? `disabled title="${lv === 3 ? 'A program is shown minute by minute' : 'Programs are compared per airing; open one for minutes'}"` : ''}>${x.n}</button>`; }).join('');
  const metrics = Object.entries(METRICS).map(([k, x]) => `<button aria-pressed="${S.metric === k && !(lv === 3 && S.gl)}" data-metric="${k}">${x.n}</button>`).join('') + (lv === 3 ? `<button aria-pressed="${S.gl}" data-act="gl">Gain and loss</button>` : '');
  const title = lv === 3 ? D?.prog.n || PROGRAMS[S.path[1]].find((_, i) => S.path[1] + i === S.path[2])?.[0] : ['TV audience by station', `${STATION(S.path[0])?.n} by category`, `${CAT(S.path[1])?.n} programs on ${STATION(S.path[0])?.n}`][lv];
  const body = empty ? `<div class="card empty"><p class="strong">No audience selected for ${esc(empty[1])}.</p><p class="muted">Pick at least one value to see the numbers.</p><button class="btn sm" data-all="${empty[0]}">Select all</button></div>`
    : `<div class="chart">${kpiHead()}${legend()}<div id="chart" style="position:relative">${ready ? '' : '<div class="skel" role="status" aria-label="Loading chart"></div>'}</div>${rangeBar()}</div>
      ${lv === 3 ? `<div class="key"><span><span class="bx"></span>CB = commercial break</span><span>Dashed line = segment start</span>${S.gl ? `<span>${sw('var(--gain)')}Tuned in</span><span>${sw('var(--loss)')}Left</span>` : ''}<label class="chk" style="padding:0"><input type="checkbox" data-act="compet" ${S.compet ? 'checked' : ''}>Show competitors in this slot</label></div>` : ''}
      <p class="s muted">Hover the chart, or focus it and use the arrow keys, to read values.${lv < 3 ? ' Tap a name to highlight it; the arrow opens the next level.' : ''}</p>`;
  $('#view').innerHTML = `<div class="title"><div><h1 style="font-size:26px">${esc(title)}</h1><p class="muted s">${lv === 3 ? esc(STATION(S.path[0]).n) + (D ? ` · ${String(D.prog.h).padStart(2, '0')}:00–${String(D.prog.h + 1).padStart(2, '0')}:00` : '') + ' · ' : ''}${esc(audienceText())}</p></div>
    <div class="row wrap"><button class="btn q sm mob" data-act="drawer">Filters${nChanged() ? ` (${nChanged()})` : ''}</button><button class="btn q sm dsk" data-act="sum" aria-pressed="${S.sum}">${S.sum ? 'Hide summary' : 'Show summary'}</button></div></div>
    <div class="ctl"><div class="sg" role="group" aria-label="Time scale">${grains}</div><div class="sg" role="group" aria-label="Measure">${metrics}</div>${crumbs()}</div>
    <div class="lay ${S.sum ? '' : 'nosum'}">${filterPanel()}<section class="col" style="gap:10px;min-width:0">${body}</section>
    ${D ? `<div class="side">${S.sum || innerWidth <= 800 ? `<section class="card"><h2 style="font-size:16px">Summary</h2>${insights()}</section>` : ''}</div>` : ''}</div>
    <p class="demo">Demo data. Fictional stations, programs, audience sizes and numbers.</p>`;
  if (D) { if (ready) chart(); else requestAnimationFrame(() => { ready = true; chart(); }); }
  save();
};
const safe = () => { try { render(); } catch (e) { $('#view').innerHTML = `<div class="note d">Something went wrong: ${esc(e.message)} <button class="link" data-act="reset">Reset view</button></div>`; console.error(e); } };

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button, a, [data-hi], .scrim'), d = b?.dataset || {};
  if (pop && !e.target.closest('.pop') && d.pop !== pop) { pop = null; if (!d.pop) { safe(); if (!b) return; } }
  if (!b) return;
  if (b.tagName === 'A') e.preventDefault();
  if (d.pop) { pop = pop === d.pop ? null : d.pop; return safe(); }
  if (d.theme != null) { S.theme = d.theme; pop = null; return safe(); }
  if (d.dens) { S.dens = d.dens; pop = null; return safe(); }
  if (d.style) { S.style = d.style; pop = null; return safe(); }
  if (d.grain) { if (!b.disabled) { S.grain = d.grain; hover = null; safe(); } return; }
  if (d.rng) { const n = GRAINS[D.g].count; setRange(D.g, n - +d.rng, n - 1); hover = null; return safe(); }
  if (d.metric) { S.metric = d.metric; S.gl = false; return safe(); }
  if (d.hi) { S.hi = S.hi === d.hi ? null : d.hi; return safe(); }
  if (d.drill) { S.path.push(d.drill); S.hi = null; hover = null; return safe(); }
  if (d.up != null) { S.path = S.path.slice(0, +d.up); S.hi = null; hover = null; return safe(); }
  if (d.all) { S.f[d.all] = allF()[d.all]; return safe(); }
  if (d.none) { S.f[d.none] = []; return safe(); }
  if (d.act === 'clearf') { S.f = allF(); return safe(); }
  if (d.act === 'drawer') { drawer = !drawer; return safe(); }
  if (d.act === 'sum') { S.sum = !S.sum; return safe(); }
  if (d.act === 'gl') { S.gl = !S.gl; return safe(); }
  if (d.act === 'reset') { const { theme, style, dens } = S; S = { ...fresh(), theme, style, dens }; pop = null; drawer = false; return safe(); }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.f) { const k = el.dataset.f, s = sel(k); el.checked ? s.add(el.value) : s.delete(el.value); S.f[k] = allF()[k].filter(v => s.has(v)); safe(); $(`[data-f="${k}"][value="${el.value}"]`)?.focus(); }
  if (el.dataset.act === 'compet') { S.compet = el.checked; safe(); }
  if (el.dataset.r && D?.rg) { const [a, b] = D.rg, w = el.dataset.r; setRange(D.g, w === 'a' ? +el.value : a, w === 'b' ? +el.value : b, w); hover = null; safe(); $(`[data-r="${w}"]`)?.focus(); }
});
document.addEventListener('input', e => { const el = e.target; if (!el.dataset.r || !D?.rg) return; const n = GRAINS[D.g].count, i = [...document.querySelectorAll('[data-r]')].map(x => +x.value), sel = $('.rsel'); sel.style.left = Math.min(...i) / (n - 1) * 100 + '%'; sel.style.width = Math.abs(i[1] - i[0]) / (n - 1) * 100 + '%'; });
const idxAt = clientX => { const r = $('#svg').getBoundingClientRect(), x = (clientX - r.left) * geo.W / (r.width || geo.W); return Math.max(0, Math.min(geo.n - 1, Math.round((x - geo.m.l) / geo.pw * (geo.n - 1)))); };
document.addEventListener('pointermove', e => { if (e.target.id === 'hit' && geo) showHover(idxAt(e.clientX)); });
document.addEventListener('pointerout', e => { if (e.target.id === 'hit') showHover(null); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (pop) { pop = null; safe(); } else if (drawer) { drawer = false; safe(); } else showHover(null); return; }
  if (e.target.id === 'svg' && geo && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { e.preventDefault(); const i = hover ?? -1; showHover(e.key === 'Home' ? 0 : e.key === 'End' ? geo.n - 1 : Math.max(0, Math.min(geo.n - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))); }
});
document.addEventListener('focusout', e => { if (e.target.id === 'svg') showHover(null); });
let rT; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { applyTheme(); if (D) chart(); }, 120); });
new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme); } catch (e) { }
safe();
}
