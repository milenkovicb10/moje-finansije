/* Mali SVG grafikoni bez spoljnih biblioteka (rade offline). */
const Charts = (() => {
  const reg = {};
  const W = 340;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const compact = (v) => { const a = Math.abs(v); const s = a >= 1e6 ? (a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',') + ' M' : a >= 1e3 ? (a / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace('.', ',') + ' k' : Math.round(a) + ''; return (v < 0 ? '−' : '') + s; };
  const nice = (max) => { if (max <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(max))); const f = max / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

  function sparkline(vals, o = {}) {
    const w = o.w || 120, h = o.h || 36;
    if (vals.length < 2) return '';
    const mn = Math.min(...vals), mx = Math.max(...vals), rg = mx - mn || 1;
    const pts = vals.map((v, i) => [(i / (vals.length - 1)) * w, h - 3 - ((v - mn) / rg) * (h - 6)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  // points: [{label, v}]; fmt: v -> string
  function area(id, points, o = {}) {
    const H = o.h || 170, pl = 6, pr = 6, pt = 14, pb = 22;
    reg[id] = { kind: 'area', points, fmt: o.fmt, W, H, pl, pr, pt, pb };
    if (!points.length) return '<div class="empty small">Nema podataka za izabrani period.</div>';
    const vs = points.map((p) => p.v);
    let mn = Math.min(...vs), mx = Math.max(...vs);
    if (mn === mx) { mn -= 1; mx += 1; }
    const padv = (mx - mn) * 0.12; mn -= padv; mx += padv;
    const X = (i) => pl + (points.length === 1 ? (W - pl - pr) / 2 : (i / (points.length - 1)) * (W - pl - pr));
    const Y = (v) => pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb);
    reg[id].X = points.map((_, i) => X(i)); reg[id].Y = points.map((p) => Y(p.v));
    const line = points.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
    const fill = line + `L${X(points.length - 1).toFixed(1)} ${H - pb}L${X(0).toFixed(1)} ${H - pb}Z`;
    const grid = [0.25, 0.5, 0.75].map((f) => `<line x1="${pl}" x2="${W - pr}" y1="${(pt + f * (H - pt - pb)).toFixed(1)}" y2="${(pt + f * (H - pt - pb)).toFixed(1)}" class="grid"/>`).join('');
    const ticks = [0, Math.floor((points.length - 1) / 2), points.length - 1].filter((v, i, a) => a.indexOf(v) === i)
      .map((i) => `<text x="${X(i).toFixed(1)}" y="${H - 5}" class="axl" text-anchor="${i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}">${esc(points[i].label)}</text>`).join('');
    const last = points.length - 1;
    return `<div class="chart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.aria || 'Grafikon')}">
      <defs><linearGradient id="g-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--em)" stop-opacity=".38"/><stop offset="1" stop-color="var(--em)" stop-opacity="0"/></linearGradient></defs>
      ${grid}<path d="${fill}" fill="url(#g-${id})"/><path d="${line}" fill="none" stroke="var(--em)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
      <line class="marker" x1="${X(last)}" x2="${X(last)}" y1="${pt - 6}" y2="${H - pb}"/><circle class="dot" cx="${X(last)}" cy="${Y(points[last].v)}" r="4.5"/>${ticks}
      <rect class="hit" x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg>
      <div class="readout"><span class="ro-l">${esc(points[last].label)}</span><b class="ro-v">${esc(o.fmt ? o.fmt(points[last].v) : points[last].v)}</b></div></div>`;
  }

  // groups: [{label, a, b}] (a = prihod, b = rashod)
  function bars(id, groups, o = {}) {
    const H = o.h || 170, pl = 4, pr = 4, pt = 10, pb = 22;
    reg[id] = { kind: 'bars', groups, fmt: o.fmt, names: o.names || ['Prihod', 'Rashod'] };
    if (!groups.length) return '<div class="empty small">Nema podataka.</div>';
    const mx = nice(Math.max(1, ...groups.flatMap((g) => [g.a, g.b])));
    const gw = (W - pl - pr) / groups.length, bw = Math.min(16, gw * 0.3);
    const Y = (v) => pt + (1 - v / mx) * (H - pt - pb);
    let s = [0.5, 1].map((f) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(mx * f).toFixed(1)}" y2="${Y(mx * f).toFixed(1)}" class="grid"/>`).join('');
    s += `<text x="${pl}" y="${pt - 1}" class="axl">${compact(mx)}</text>`;
    groups.forEach((g, i) => {
      const cx = pl + gw * i + gw / 2, hA = Math.max(0, H - pb - Y(g.a)), hB = Math.max(0, H - pb - Y(g.b));
      s += `<g class="bg" data-i="${i}"><rect x="${(cx - gw / 2).toFixed(1)}" y="0" width="${gw.toFixed(1)}" height="${H}" fill="transparent"/>
        <rect class="b-a" x="${(cx - bw - 1.5).toFixed(1)}" y="${(H - pb - hA).toFixed(1)}" width="${bw.toFixed(1)}" height="${hA.toFixed(1)}" rx="4"/>
        <rect class="b-b" x="${(cx + 1.5).toFixed(1)}" y="${(H - pb - hB).toFixed(1)}" width="${bw.toFixed(1)}" height="${hB.toFixed(1)}" rx="4"/>
        <text x="${cx.toFixed(1)}" y="${H - 5}" class="axl" text-anchor="middle">${esc(g.label)}</text></g>`;
    });
    const li = groups.length - 1;
    return `<div class="chart" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" width="100%">${s}</svg>
      <div class="readout"><span class="ro-l">${esc(groups[li].label)}</span><span class="ro-v"><i class="lg lg-a"></i>${esc(o.fmt(groups[li].a))} <i class="lg lg-b"></i>${esc(o.fmt(groups[li].b))}</span></div></div>`;
  }

  // jedna serija stubića (npr. plata po mesecima)
  function singleBars(id, items, o = {}) {
    return bars(id, items.map((i) => ({ label: i.label, a: i.v, b: 0 })), { ...o, names: [o.name || 'Iznos', ''], single: true });
  }

  const PALETTE = ['#10d98c', '#5aa9ff', '#f5b942', '#b388ff', '#ff7a90', '#4dd0e1', '#a3e635', '#fb923c', '#94a3b8', '#f472b6', '#38bdf8', '#facc15', '#7c8aa5'];
  function donut(items, o = {}) {
    const tot = items.reduce((s, i) => s + Math.max(0, i.v), 0);
    if (!tot) return '<div class="empty small">Nema podataka.</div>';
    const R = 54, C = 2 * Math.PI * R; let off = 0;
    const arcs = items.filter((i) => i.v > 0).map((it, k) => {
      const len = (it.v / tot) * C, col = it.color || PALETTE[k % PALETTE.length];
      const a = `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${col}" stroke-width="16" stroke-dasharray="${Math.max(0, len - 2).toFixed(2)} ${(C - Math.max(0, len - 2)).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 70 70)" stroke-linecap="butt"/>`;
      off += len; it._c = col; return a;
    }).join('');
    const legend = items.filter((i) => i.v > 0).map((it) => `<div class="lgi"><i style="background:${it._c}"></i><span>${esc(it.label)}</span><b>${esc(o.fmtV ? o.fmtV(it) : Math.round((it.v / tot) * 100) + '%')}</b></div>`).join('');
    return `<div class="donut-wrap"><svg viewBox="0 0 140 140" width="132" height="132" role="img"><circle cx="70" cy="70" r="${R}" fill="none" stroke="var(--line)" stroke-width="16"/>${arcs}
      <text x="70" y="67" text-anchor="middle" class="dc-t">${esc(o.centerTop || '')}</text><text x="70" y="84" text-anchor="middle" class="dc-b">${esc(o.centerBottom || '')}</text></svg><div class="legend">${legend}</div></div>`;
  }

  function hbars(items, o = {}) {
    if (!items.length) return '<div class="empty small">Nema podataka.</div>';
    const mx = Math.max(...items.map((i) => i.v)) || 1, tot = items.reduce((s, i) => s + i.v, 0) || 1;
    return `<div class="hbars">${items.map((it, k) => `<div class="hb"><div class="hb-t"><span>${esc(it.label)}</span><b>${esc(o.fmt(it.v))}<em>${Math.round((it.v / tot) * 100)}%</em></b></div><div class="hb-bar"><i style="width:${Math.max(2, (it.v / mx) * 100)}%;background:${it.color || PALETTE[k % PALETTE.length]}"></i></div></div>`).join('')}</div>`;
  }

  function hydrate(root) {
    root.querySelectorAll('.chart[data-chart]').forEach((el) => {
      const c = reg[el.dataset.chart]; if (!c) return;
      const svg = el.querySelector('svg'), ro = el.querySelector('.readout');
      if (c.kind === 'area') {
        const mk = svg.querySelector('.marker'), dot = svg.querySelector('.dot');
        const move = (ev) => {
          const r = svg.getBoundingClientRect(), x = ((ev.clientX - r.left) / r.width) * c.W;
          let bi = 0, bd = 1e9; c.X.forEach((px, i) => { const d = Math.abs(px - x); if (d < bd) { bd = d; bi = i; } });
          mk.setAttribute('x1', c.X[bi]); mk.setAttribute('x2', c.X[bi]); dot.setAttribute('cx', c.X[bi]); dot.setAttribute('cy', c.Y[bi]);
          ro.querySelector('.ro-l').textContent = c.points[bi].label; ro.querySelector('.ro-v').textContent = c.fmt ? c.fmt(c.points[bi].v) : c.points[bi].v;
        };
        svg.addEventListener('pointerdown', (e) => { move(e); try { svg.setPointerCapture(e.pointerId); } catch {} });
        svg.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') move(e); });
        svg.style.touchAction = 'pan-y';
      } else if (c.kind === 'bars') {
        svg.querySelectorAll('.bg').forEach((g) => g.addEventListener('click', () => {
          const gr = c.groups[+g.dataset.i]; ro.querySelector('.ro-l').textContent = gr.label;
          ro.querySelector('.ro-v').innerHTML = c.names[1] === '' ? esc(c.fmt(gr.a)) : `<i class="lg lg-a"></i>${esc(c.fmt(gr.a))} <i class="lg lg-b"></i>${esc(c.fmt(gr.b))}`;
          svg.querySelectorAll('.bg').forEach((x) => x.classList.toggle('sel', x === g));
        }));
      }
    });
  }
  return { sparkline, area, bars, singleBars, donut, hbars, hydrate, PALETTE, compact };
})();
