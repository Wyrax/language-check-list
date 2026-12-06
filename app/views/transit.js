/* Design 2 — Transit map: the whole A0→C1 route as one metro line, a station per topic. */
{
  const GP = window.GP, S = GP.state, esc = GP.esc;
  let root, map, svg, tip, card, lines, ro, lastW = 0, layout = null;

  const lvIndex = () => Object.fromEntries(GP.lang().levels.map((l, i) => [l.id, i]));

  function draw() {
    if (!map) return;
    const W = map.clientWidth;
    if (!W) return;
    lastW = W;
    const ts = GP.topics(), N = ts.length, li = lvIndex();
    const st = GP.stats(), sel = S.sel.transit, filtering = GP.filtering();
    const narrow = W < 560;
    const R = narrow ? 7 : 8, rowH = narrow ? 66 : 78, padX = rowH / 2 + 16, top = 56;
    const usable = W - padX * 2, minSp = narrow ? 27 : 33;
    const per = Math.max(2, Math.min(N, Math.floor(usable / minSp) + 1));
    const sp = per > 1 ? usable / (per - 1) : 0;
    const rows = Math.ceil(N / per);
    const H = top + (rows - 1) * rowH + 60;
    const pos = ts.map((t, i) => {
      const r = Math.floor(i / per), c = i % per;
      return { x: padX + (r % 2 ? per - 1 - c : c) * sp, y: top + r * rowH, r };
    });
    layout = { ts, pos, R };

    let segs = '', stations = '', labels = '';
    for (let i = 0; i < N - 1; i++) {
      const a = pos[i], b = pos[i + 1];
      const same = ts[i].lvl === ts[i + 1].lvl;
      const d = a.r === b.r
        ? `M${a.x.toFixed(1)},${a.y}H${b.x.toFixed(1)}`
        : `M${a.x.toFixed(1)},${a.y}A${rowH / 2},${rowH / 2} 0 0 ${a.r % 2 === 0 ? 1 : 0} ${b.x.toFixed(1)},${b.y}`;
      segs += `<path class="${same ? `seg L${li[ts[i].lvl]}` : 'seg xfer'}" d="${d}"/>`;
    }
    const L = GP.lang();
    ts.forEach((t, i) => {
      const { x, y } = pos[i];
      const it = GP.item(t.id), s = it.s | 0, du = GP.due(it);
      const first = i === 0 || ts[i - 1].lvl !== t.lvl;
      const cls = `st L${li[t.lvl]} s${s}${filtering && !GP.matches(t) ? ' dim' : ''}${sel === t.id ? ' sel' : ''}${t.extra ? ' ex' : ''}`;
      const hit = Math.max(R + 5, Math.min(sp / 2, 18));
      stations += `<g class="${cls}" data-act="open" data-id="${t.id}" data-i="${i}" data-fk="st-${t.id}" tabindex="0" role="button"
        aria-label="${esc(`${t.lvl}, ${t.t}: ${GP.STAGES[s]}`)}" transform="translate(${x.toFixed(1)},${y})">
        <circle class="hit" r="${hit.toFixed(1)}"/>${first ? `<circle class="xch" r="${R + 5}"/>` : ''}
        <circle class="ring" r="${R}"/>${s === 1 || s === 2 ? `<circle class="core" r="${(R * (s === 1 ? 0.36 : 0.64)).toFixed(1)}"/>` : ''}
        ${du && du.due ? `<circle class="duedot" cx="${(R * 0.9).toFixed(1)}" cy="${(-R * 0.9).toFixed(1)}" r="3.8"/>` : ''}</g>`;
      if (first) {
        const lv = L.levels[li[t.lvl]], by = y - R - 24;
        const nameW = lv.name.length * 7.6 + 8;
        const right = x + 24 + nameW < W - 6;
        labels += `<g class="badge L${li[t.lvl]}" transform="translate(${x.toFixed(1)},${by})"><rect x="-18" y="-12" width="36" height="24" rx="12"/><text y="5">${lv.id}</text></g>
          <text class="lvname" x="${(right ? x + 24 : x - 24).toFixed(1)}" y="${by + 5}" text-anchor="${right ? 'start' : 'end'}">${esc(lv.name)}</text>`;
      }
    });
    let here = '';
    if (st.next) {
      const i = ts.findIndex(t => t.id === st.next.id);
      if (i >= 0) {
        const { x, y } = pos[i];
        const lx = Math.min(Math.max(x, 56), W - 56);
        here = `<g class="here" transform="translate(${x.toFixed(1)},${y})"><circle class="pulse" r="${R + 3}"/></g>
          <g class="herelab" transform="translate(${lx.toFixed(1)},${y + R + 21})"><rect x="-50" y="-12" width="100" height="24" rx="6"/><text y="5">You are here</text></g>`;
      }
    }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.height = H + 'px';
    svg.innerHTML = `<g class="segs">${segs}</g>${here}<g class="sts">${stations}</g><g class="labels">${labels}</g>`;
    tip.hidden = true;
  }

  function showTip(g) {
    if (!layout || !g) return;
    const i = +g.dataset.i, t = layout.ts[i], p = layout.pos[i];
    if (!t || !p) return;
    tip.innerHTML = `<b>${esc(GP.short(t.t))}</b><span>${t.lvl} · ${GP.STAGES[GP.item(t.id).s | 0]}</span>`;
    tip.hidden = false;
    const w = tip.offsetWidth, W = map.clientWidth;
    tip.style.left = Math.min(Math.max(p.x - w / 2, 4), W - w - 4) + 'px';
    tip.style.top = (p.y - layout.R - 12) + 'px';
  }

  function renderCard(st) {
    const sel = S.sel.transit && GP.topic(S.sel.transit) ? S.sel.transit : null;
    const id = sel || (st.next && st.next.id);
    card.classList.toggle('sheet', !!sel);
    card.dataset.anchor = id || '';
    root.querySelector('.tr-scrim').hidden = !sel;
    if (!id) { card.innerHTML = `<p class="tr-k">All stations reached</p><p class="muted">Every topic is fluent. Keep the reviews going.</p>`; return; }
    const t = GP.topic(id);
    card.innerHTML = `<div class="tr-cardhead"><span class="tr-k">${sel ? 'Station' : 'Next stop'}</span>
        <span class="tr-badge L${lvIndex()[t.lvl]}">${t.lvl}</span>
        ${sel ? `<button class="tr-x" data-act="close-sel" aria-label="Close station">${GP.ui.icon('x')}</button>` : ''}</div>${GP.ui.card(id)}`;
  }

  function renderLines(st) {
    const L = GP.lang(), sel = S.sel.transit, filtering = GP.filtering();
    lines.innerHTML = `<h2 class="tr-h">All lines</h2><div class="tr-grid">${L.levels.map((lv, i) => {
      const b = st.byLevel[i];
      const list = lv.topics.filter(GP.visible);
      return `<section class="tr-line L${i}"><h3><span class="tr-badge L${i}">${lv.id}</span>${esc(lv.name)}<small>${b.counts[3]}/${b.total} fluent</small></h3>
        <ol>${list.map(t => {
          const it = GP.item(t.id), s = it.s | 0, du = GP.due(it);
          return `<li class="s${s}${filtering && !GP.matches(t) ? ' dim' : ''}${sel === t.id ? ' sel' : ''}${t.extra ? ' ex' : ''}">
            <button data-act="open" data-id="${t.id}" data-fk="ls-${t.id}"><i class="dot"></i><span>${esc(GP.short(t.t))}${t.extra ? ' <em>suggested</em>' : ''}</span>${du && du.due ? '<b class="tr-due">review</b>' : ''}</button></li>`;
        }).join('')}</ol></section>`;
    }).join('')}</div>`;
  }

  GP.Views.transit = {
    mount(el) {
      root = document.createElement('div');
      root.className = 'tr';
      root.innerHTML = `<div class="tr-wrap in">
          <div class="tr-mapcol">
            <div class="tr-legend" aria-hidden="true">
              <span><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/></svg>Not started</span>
              <span><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/><circle class="core" r="2.6"/></svg>Learned</span>
              <span><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/><circle class="core" r="4.5"/></svg>Practiced</span>
              <span class="lg3"><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/></svg>Fluent</span>
              <span><svg viewBox="-10 -10 20 20"><circle class="ring" r="7"/><circle class="duedot" cx="6" cy="-6" r="3.6"/></svg>Review due</span>
              <span><svg viewBox="-12 -12 24 24"><circle class="xch" r="11"/><circle class="ring" r="7"/></svg>Change for next level</span>
            </div>
            <div class="tr-map"><svg role="group" aria-label="Route map from A0 to C1"></svg><div class="tr-tip" hidden></div></div>
          </div>
          <aside class="tr-card" aria-live="polite"></aside>
          <div class="tr-scrim" data-act="close-sel" hidden></div>
          <div class="tr-lines"></div>
        </div>`;
      el.appendChild(root);
      map = root.querySelector('.tr-map');
      svg = map.querySelector('svg');
      tip = map.querySelector('.tr-tip');
      card = root.querySelector('.tr-card');
      lines = root.querySelector('.tr-lines');
      ro = new ResizeObserver(() => { if (map.clientWidth !== lastW) draw(); });
      ro.observe(map);
      svg.addEventListener('pointerover', e => showTip(e.target.closest('.st')));
      svg.addEventListener('pointerleave', () => { tip.hidden = true; });
      svg.addEventListener('focusin', e => showTip(e.target.closest('.st')));
      svg.addEventListener('focusout', () => { tip.hidden = true; });
      svg.addEventListener('keydown', e => {
        const g = e.target.closest('.st');
        if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
      });
    },
    unmount() { if (ro) ro.disconnect(); root = map = svg = tip = card = lines = ro = layout = null; lastW = 0; },
    render(st) {
      if (!root) return;
      draw();
      renderCard(st);
      renderLines(st);
    },
  };
}
